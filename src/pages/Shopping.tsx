import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowUpDown, Check, Pencil, Plus, Search, Share2, ShoppingCart, Trash2, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import {
    deleteShoppingList,
    type PantryItem,
    type ShoppingItem,
    type ShoppingListSummary,
} from '@/lib/api';
import {
    useBuyShoppingItem,
    useDeleteShoppingItem,
    useOfflineSync,
    usePantry,
    useReopenShoppingItem,
    useShoppingItems,
    useShoppingLists,
    useShoppingRealtime,
    useUpdateShoppingItem,
} from '@/hooks/useShopping';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { PullToRefreshIndicator } from '@/components/ui/PullToRefreshIndicator';
import { useAuth } from '@/contexts/AuthContext';
import { MobileHeader } from '@/components/calendar/MobileHeader';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CategorySection } from '@/components/shopping/CategorySection';
import { formatAmount, groupItemsByCategory } from '@/data/shoppingCatalog';
import { ShoppingListCard } from '@/components/shopping/ShoppingListCard';
import { ListFormDialog } from '@/components/shopping/ListFormDialog';
import { ShareListDialog } from '@/components/shopping/ShareListDialog';
import { ShoppingSearchSheet } from '@/components/shopping/ShoppingSearchSheet';
import { ShoppingTile } from '@/components/shopping/ShoppingTile';
import { EditShoppingItemDialog } from '@/components/shopping/EditShoppingItemDialog';
import { PantryView } from '@/components/shopping/PantryView';
import { itemIcon } from '@/components/shopping/categoryIcons';
import { InitialAvatar } from '@/components/moodboards/InitialAvatar';
import { cn } from '@/lib/utils';

type Segment = 'lists' | 'pantry';
type SortMode = 'aisle' | 'alpha' | 'recent';

const SORT_MODE_STORAGE_KEY = 'freecal_shopping_sort_mode';
const SELECTED_LIST_STORAGE_KEY = 'freecal_shopping_selected_list_id';

const SORT_OPTIONS: Array<{ id: SortMode; label: string }> = [
    { id: 'aisle', label: 'Nach Gang (Standard)' },
    { id: 'alpha', label: 'Alphabetisch (A–Z)' },
    { id: 'recent', label: 'Zuletzt hinzugefügt' },
];

function readStorage(key: string): string | null {
    try {
        return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    } catch {
        return null;
    }
}

function writeStorage(key: string, value: string | null): void {
    try {
        if (typeof window === 'undefined') return;
        if (value === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, value);
    } catch {
        // ignore storage errors
    }
}

function readInitialSortMode(): SortMode {
    const saved = readStorage(SORT_MODE_STORAGE_KEY);
    if (saved === 'aisle' || saved === 'alpha' || saved === 'recent') return saved;
    return 'aisle';
}

/**
 * Shopping tab: Bring!-style lists ("Listen") + the shared household
 * stock ("Vorrat Zuhause"). Detail view groups open items by category;
 * tapping a red tile buys it (and stocks the pantry when enabled).
 */
export function Shopping() {
    const { user } = useAuth();
    const queryClient = useQueryClient();
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const { syncStatus } = useShoppingRealtime(user?.id);
    const { isOnline, pendingCount } = useOfflineSync();
    const { lists, loading: listsLoading, refreshLists } = useShoppingLists();
    const [segment, setSegment] = useState<Segment>('lists');
    const [selectedListId, setSelectedListId] = useState<string | null>(() =>
        readStorage(SELECTED_LIST_STORAGE_KEY),
    );
    const [showCreate, setShowCreate] = useState(false);
    const [editingList, setEditingList] = useState<ShoppingListSummary | null>(null);
    const [sharingList, setSharingList] = useState<ShoppingListSummary | null>(null);
    const [deletingList, setDeletingList] = useState<ShoppingListSummary | null>(null);

    const selectList = (id: string | null) => {
        setSelectedListId(id);
        writeStorage(SELECTED_LIST_STORAGE_KEY, id);
    };

    // Clear stale persisted list selection once lists finish loading.
    useEffect(() => {
        if (!listsLoading && selectedListId && !lists.some(l => l.id === selectedListId)) {
            selectList(null);
        }
    }, [lists, listsLoading, selectedListId]);

    const selectedList = lists.find(l => l.id === selectedListId) ?? null;
    const pantryOwners = useMemo(
        () => (user ? [user.id, ...lists.map(l => l.owner_id)] : []),
        [user, lists],
    );
    const { pantry, loading: pantryLoading, refreshPantry } = usePantry(pantryOwners);
    const pantryCount = pantry.length;

    const handleChanged = () => {
        refreshLists();
        refreshPantry();
    };

    const { pullDistance, refreshing } = usePullToRefresh({
        containerRef: scrollContainerRef,
        onRefresh: async () => {
            refreshLists();
            refreshPantry();
            await Promise.all([
                queryClient.refetchQueries({ queryKey: ['shopping-lists'], type: 'active' }),
                queryClient.refetchQueries({ queryKey: ['shopping-items'], type: 'active' }),
                queryClient.refetchQueries({ queryKey: ['pantry'], type: 'active' }),
            ]);
        },
        enabled: isOnline,
    });

    const handleDelete = async () => {
        if (!deletingList) return;
        try {
            await deleteShoppingList(deletingList.id);
            toast.success('Liste gelöscht');
            if (selectedListId === deletingList.id) selectList(null);
            handleChanged();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Löschen fehlgeschlagen');
        } finally {
            setDeletingList(null);
        }
    };

    return (
        <div className="flex h-[100dvh] flex-col bg-background">
            <MobileHeader
                title="Einkauf"
                showBack={!!selectedList}
                onBack={() => selectList(null)}
                rightAction={
                    <div className="flex items-center gap-2">
                        {!isOnline ? (
                            <span
                                className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300"
                                title="Offline-Modus aktiv – Änderungen werden automatisch synchronisiert"
                            >
                                <WifiOff className="h-3 w-3" />
                                Offline{pendingCount > 0 ? ` (${pendingCount})` : ''}
                            </span>
                        ) : pendingCount > 0 ? (
                            <span
                                className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300"
                                title="Ausstehende Offline-Änderungen werden synchronisiert"
                            >
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                Ausstehend ({pendingCount})
                            </span>
                        ) : (
                            syncStatus !== 'connecting' && (
                                <span
                                    className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                                    title={syncStatus === 'live' ? 'Echtzeit-Synchronisation aktiv' : 'Fallback-Polling alle 15s'}
                                >
                                    <span
                                        className={cn(
                                            'h-1.5 w-1.5 rounded-full',
                                            syncStatus === 'live' ? 'bg-emerald-500' : 'bg-amber-500',
                                        )}
                                    />
                                    {syncStatus === 'live' ? 'Live' : 'Sync'}
                                </span>
                            )
                        )}
                        {segment === 'lists' && !selectedList && (
                            <Button size="sm" className="h-8 px-2.5 text-xs" onClick={() => setShowCreate(true)}>
                                <Plus className="mr-1 h-3.5 w-3.5" />
                                Neu
                            </Button>
                        )}
                    </div>
                }
            />

            {/* Segment switcher: Listen | Vorrat (Bring! has no pantry — our twist, same style) */}
            <div className="border-b border-border px-4 pb-2 pt-2">
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
                    {(
                        [
                            { id: 'lists', label: 'Listen' },
                            { id: 'pantry', label: `Vorrat Zuhause${pantryCount > 0 ? ` (${pantryCount})` : ''}` },
                        ] as { id: Segment; label: string }[]
                    ).map(tab => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setSegment(tab.id)}
                            className={cn(
                                'rounded-lg py-1.5 text-sm font-medium transition-colors',
                                segment === tab.id
                                    ? 'bg-card text-foreground shadow-sm'
                                    : 'text-muted-foreground',
                            )}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 pb-24 pt-3">
                <PullToRefreshIndicator pullDistance={pullDistance} refreshing={refreshing} />
                {segment === 'pantry' ? (
                    <PantryView pantry={pantry} loading={pantryLoading} lists={lists} onChanged={handleChanged} />
                ) : selectedList ? (
                    <ListDetail
                        list={selectedList}
                        pantry={pantry}
                        onChanged={handleChanged}
                        onShare={() => setSharingList(selectedList)}
                        onEdit={() => setEditingList(selectedList)}
                        onDelete={() => setDeletingList(selectedList)}
                    />
                ) : listsLoading ? (
                    <div className="space-y-3">
                        {Array.from({ length: 3 }).map((_, i) => (
                            <Skeleton key={i} className="h-24 w-full rounded-2xl" />
                        ))}
                    </div>
                ) : lists.length === 0 ? (
                    <div className="flex h-[55vh] flex-col items-center justify-center gap-4 px-6 text-center">
                        <ShoppingCart className="h-12 w-12 text-muted-foreground/30" />
                        <div className="space-y-1">
                            <h3 className="font-medium">Keine Listen vorhanden</h3>
                            <p className="text-sm text-muted-foreground">
                                Lege z. B. „Lebensmittel", „Haushalt" oder „Einrichtung" an und teile sie mit deinem
                                Haushalt.
                            </p>
                        </div>
                        <Button onClick={() => setShowCreate(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            Erste Liste erstellen
                        </Button>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {lists.map(list => (
                            <ShoppingListCard
                                key={list.id}
                                list={list}
                                onOpen={selected => selectList(selected.id)}
                            />
                        ))}
                    </div>
                )}
            </div>

            <ListFormDialog open={showCreate} onOpenChange={setShowCreate} onSaved={handleChanged} />
            <ListFormDialog
                open={!!editingList}
                onOpenChange={open => !open && setEditingList(null)}
                list={editingList}
                onSaved={handleChanged}
            />
            {sharingList && (
                <ShareListDialog
                    list={sharingList}
                    open={!!sharingList}
                    onOpenChange={open => !open && setSharingList(null)}
                    onChanged={handleChanged}
                />
            )}
            <AlertDialog open={!!deletingList} onOpenChange={open => !open && setDeletingList(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Liste löschen?</AlertDialogTitle>
                        <AlertDialogDescription>
                            „{deletingList?.name}" wird mit allen Artikeln endgültig gelöscht. Der Vorrat bleibt
                            erhalten.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete}>Löschen</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

function ListDetail({
    list,
    pantry,
    onShare,
    onEdit,
    onDelete,
}: {
    list: ShoppingListSummary;
    pantry: PantryItem[];
    onChanged: () => void;
    onShare: () => void;
    onEdit: () => void;
    onDelete: () => void;
}) {
    const { openItems, boughtItems, loading, refreshItems } = useShoppingItems(list.id);
    const buyMutation = useBuyShoppingItem(list);
    const reopenMutation = useReopenShoppingItem(list.id);
    const updateMutation = useUpdateShoppingItem(list.id);
    const deleteMutation = useDeleteShoppingItem(list.id);
    const [showSearch, setShowSearch] = useState(false);
    const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null);
    const [sortMode, setSortMode] = useState<SortMode>(readInitialSortMode);
    const buyingId = buyMutation.isPending ? (buyMutation.variables?.id ?? null) : null;

    const handleChangeSortMode = (mode: SortMode) => {
        setSortMode(mode);
        writeStorage(SORT_MODE_STORAGE_KEY, mode);
    };

    const grouped = useMemo(
        () => groupItemsByCategory(openItems, list.template),
        [openItems, list.template],
    );

    const flatSortedItems = useMemo(() => {
        if (sortMode === 'alpha') {
            return [...openItems].sort((a, b) => a.name.localeCompare(b.name, 'de'));
        }
        if (sortMode === 'recent') {
            return [...openItems].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
        }
        return openItems;
    }, [openItems, sortMode]);

    const handleBuy = (item: ShoppingItem) => {
        buyMutation.mutate(item);
    };

    const handleReopen = (item: ShoppingItem) => {
        reopenMutation.mutate(item);
    };

    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                    <h2 className="truncate text-xl font-bold">{list.name}</h2>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <div className="flex -space-x-1.5">
                            {list.members.slice(0, 3).map(member => (
                                <InitialAvatar
                                    key={member.user_id}
                                    name={member.display_name}
                                    color={member.calendar_color}
                                />
                            ))}
                        </div>
                        <span>
                            {list.open_count} offen{list.track_to_pantry ? ' · → Vorrat' : ''}
                        </span>
                    </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8" title="Sortierung wählen">
                                <ArrowUpDown className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {SORT_OPTIONS.map(option => (
                                <DropdownMenuItem
                                    key={option.id}
                                    onClick={() => handleChangeSortMode(option.id)}
                                    className="flex items-center justify-between gap-3"
                                >
                                    <span>{option.label}</span>
                                    {sortMode === option.id && <Check className="h-3.5 w-3.5 text-primary" />}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <Button variant="ghost" size="icon" className="h-8 w-8" title="Teilen" onClick={onShare}>
                        <Share2 className="h-4 w-4" />
                    </Button>
                    {list.is_owner && (
                        <>
                            <Button variant="ghost" size="icon" className="h-8 w-8" title="Umbenennen" onClick={onEdit}>
                                <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" title="Löschen" onClick={onDelete}>
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </>
                    )}
                </div>
            </div>

            {loading ? (
                <div className="grid grid-cols-3 gap-2">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <Skeleton key={i} className="h-[92px] rounded-xl" />
                    ))}
                </div>
            ) : openItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
                    <p className="text-sm font-medium">Alles eingekauft! 🎉</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Tippe unten auf „Ich brauche …", um neue Artikel hinzuzufügen.
                    </p>
                </div>
            ) : sortMode === 'aisle' ? (
                grouped.map(({ category, items }) => (
                    <CategorySection
                        key={category.id}
                        categoryId={category.id}
                        items={items}
                        onBuy={handleBuy}
                        onEdit={setEditingItem}
                        busyId={buyingId}
                    />
                ))
            ) : (
                <div className="grid grid-cols-3 gap-2">
                    {flatSortedItems.map(item => (
                        <ShoppingTile
                            key={item.id}
                            icon={itemIcon(item.catalog_key, item.category, item.name)}
                            label={item.name}
                            sub={formatAmount(item)}
                            tone="open"
                            disabled={buyingId === item.id}
                            onClick={() => handleBuy(item)}
                            onEdit={() => setEditingItem(item)}
                        />
                    ))}
                </div>
            )}

            {boughtItems.length > 0 && (
                <section>
                    <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Zuletzt verwendet</h3>
                    <div className="grid grid-cols-3 gap-2">
                        {recentPreview(boughtItems, openItems).map(item => (
                            <ShoppingTile
                                key={item.catalog_key}
                                icon={itemIcon(item.catalog_key, item.category, item.name)}
                                label={item.name}
                                tone="muted"
                                onClick={() => handleReopen(item)}
                            />
                        ))}
                    </div>
                </section>
            )}

            {/* Sticky Bring!-style search bar */}
            <div className="sticky bottom-0 -mx-4 border-t border-border bg-background/95 px-4 py-2 backdrop-blur-sm">
                <button
                    type="button"
                    onClick={() => setShowSearch(true)}
                    className="flex h-11 w-full items-center gap-2 rounded-xl border border-input bg-card px-3 text-sm text-muted-foreground"
                >
                    <Search className="h-4 w-4" />
                    Ich brauche …
                    {openItems.length > 0 && (
                        <Badge variant="secondary" className="ml-auto">
                            {openItems.length}
                        </Badge>
                    )}
                </button>
            </div>

            <ShoppingSearchSheet
                list={list}
                openItems={openItems}
                boughtItems={boughtItems}
                pantry={pantry}
                open={showSearch}
                onOpenChange={setShowSearch}
                onAdded={refreshItems}
            />

            <EditShoppingItemDialog
                item={editingItem}
                template={list.template}
                open={!!editingItem}
                onOpenChange={open => !open && setEditingItem(null)}
                saving={updateMutation.isPending || deleteMutation.isPending}
                onSave={updates => {
                    if (!editingItem) return;
                    updateMutation.mutate({ itemId: editingItem.id, updates });
                    setEditingItem(null);
                }}
                onDelete={() => {
                    if (!editingItem) return;
                    deleteMutation.mutate(editingItem);
                    setEditingItem(null);
                }}
            />
        </div>
    );
}

/** Dedup bought history to one tile per article (most recent first). */
function recentPreview(bought: ShoppingItem[], open: ShoppingItem[]): ShoppingItem[] {
    const openKeys = new Set(open.map(item => item.catalog_key));
    const seen = new Set<string>();
    return bought
        .slice()
        .sort((a, b) => (b.bought_at || '').localeCompare(a.bought_at || ''))
        .filter(item => {
            if (seen.has(item.catalog_key) || openKeys.has(item.catalog_key)) return false;
            seen.add(item.catalog_key);
            return true;
        })
        .slice(0, 6);
}

export default Shopping;
