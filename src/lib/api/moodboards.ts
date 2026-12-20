import { supabase } from '../supabase';
import { prepareMoodBoardImage } from '../../utils/imageCompression';
import { fetchRelationships } from './relationships';

// MOOD BOARDS API
// ============================================================
// Mood/Story boards are shared Pinterest-style collections for shopping,
// interior and outfit ideas. Data access is Supabase-direct (RLS lives in
// supabase/moodboards.sql); images live in the private storage bucket
// 'board-images' and are served via short-lived signed URLs. Uploads are
// compressed to WebP on the client, see src/utils/imageCompression.ts.
// ============================================================

export const MOOD_BOARD_IMAGE_BUCKET = 'board-images';
export const MOOD_BOARD_SIGNED_URL_TTL_SECONDS = 2 * 60 * 60;

export type MoodBoardCategory = 'shopping' | 'interior' | 'outfit' | 'other';
export type MoodBoardRole = 'editor' | 'viewer';
export type MoodBoardVoteValue = -1 | 0 | 1;

export interface MoodBoardContact {
    id: string;
    display_name: string;
    avatar_url: string | null;
    calendar_color: string | null;
}

export interface MoodBoardMember {
    user_id: string;
    role: MoodBoardRole;
    display_name: string;
    avatar_url: string | null;
    calendar_color: string | null;
}

export interface MoodBoardPreviewImage {
    id: string;
    /** Signed preview URL (short-lived). */
    url: string;
}

export interface MoodBoardSummary {
    id: string;
    owner_id: string;
    owner_name: string;
    owner_color: string | null;
    title: string;
    description: string | null;
    category: MoodBoardCategory;
    created_at: string;
    updated_at: string;
    is_owner: boolean;
    my_role: 'owner' | MoodBoardRole;
    members: MoodBoardMember[];
    item_count: number;
    /** Up to 4 preview images for the overview tile mosaic. */
    preview_images: MoodBoardPreviewImage[];
}

export interface MoodBoardItem {
    id: string;
    board_id: string;
    user_id: string;
    note: string | null;
    link_url: string | null;
    price: number | null;
    created_at: string;
    updated_at: string;
    uploader_name: string;
    uploader_color: string | null;
    /** Storage path of the full-size image, signed lazily when opening detail view. */
    image_path: string;
    /** Signed full-size URL (short-lived; signed on demand in PinDetailDialog). */
    image_url: string | null;
    /** Signed thumbnail URL (short-lived). */
    preview_url: string | null;
    up_votes: number;
    down_votes: number;
    my_vote: MoodBoardVoteValue;
    comments_count: number;
}

export interface MoodBoardDetail {
    board: MoodBoardSummary;
    items: MoodBoardItem[];
}

export interface MoodBoardComment {
    id: string;
    item_id: string;
    user_id: string;
    content: string;
    created_at: string;
    author_name: string;
    author_color: string | null;
}

export interface MoodBoardItemInput {
    note?: string | null;
    link_url?: string | null;
    price?: number | null;
}

export interface CreateMoodBoardInput {
    title: string;
    description?: string | null;
    category?: MoodBoardCategory;
}

// Raw row shapes as returned by Supabase (snake_case).
interface MoodBoardRow {
    id: string;
    owner_id: string;
    title: string;
    description: string | null;
    category: string;
    created_at: string;
    updated_at: string;
}

interface MoodBoardMemberRow {
    board_id: string;
    user_id: string;
    role: string;
}

interface MoodBoardPreviewItemRow {
    id: string;
    board_id: string;
    preview_path: string;
    created_at: string;
}

interface MoodBoardItemRow {
    id: string;
    board_id: string;
    user_id: string;
    image_path: string;
    preview_path: string;
    note: string | null;
    link_url: string | null;
    price: number | string | null;
    created_at: string;
    updated_at: string;
}

interface MoodBoardVoteRow {
    item_id: string;
    user_id: string;
    value: number;
}

interface SignedUrlEntry {
    path?: string | null;
    signedUrl?: string | null;
    signedURL?: string | null;
}

/** Batch-sign storage paths (chunked); unresolvable paths are skipped. */
async function createMoodBoardSignedUrlMap(
    paths: string[],
    expiresIn: number = MOOD_BOARD_SIGNED_URL_TTL_SECONDS,
): Promise<Map<string, string>> {
    const uniquePaths = [...new Set(paths.filter(Boolean))];
    const urlMap = new Map<string, string>();
    const chunkSize = 100;

    for (let i = 0; i < uniquePaths.length; i += chunkSize) {
        const chunk = uniquePaths.slice(i, i + chunkSize);
        const { data, error } = await supabase.storage
            .from(MOOD_BOARD_IMAGE_BUCKET)
            .createSignedUrls(chunk, expiresIn);

        if (error) {
            console.error('[MoodBoards] createSignedUrls failed:', error);
            continue;
        }

        ((data || []) as SignedUrlEntry[]).forEach(entry => {
            const url = entry.signedUrl || entry.signedURL;
            if (entry.path && url) urlMap.set(entry.path, url);
        });
    }

    return urlMap;
}

async function removeMoodBoardFiles(paths: (string | null | undefined)[]): Promise<void> {
    const uniquePaths = [...new Set(paths.filter((p): p is string => !!p))];
    const chunkSize = 100;

    for (let i = 0; i < uniquePaths.length; i += chunkSize) {
        const { error } = await supabase.storage
            .from(MOOD_BOARD_IMAGE_BUCKET)
            .remove(uniquePaths.slice(i, i + chunkSize));
        if (error) console.error('[MoodBoards] storage remove failed:', error);
    }
}

function normalizeMoodBoardLink(link?: string | null): string | null {
    const trimmed = link?.trim();
    if (!trimmed) return null;
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function buildMoodBoardSummary(
    board: MoodBoardRow,
    members: MoodBoardMemberRow[],
    profileMap: Map<string, MoodBoardContact>,
    itemCount: number,
    previewImages: MoodBoardPreviewImage[],
    userId: string,
): MoodBoardSummary {
    const myMembership = members.find(m => m.user_id === userId);
    return {
        id: board.id,
        owner_id: board.owner_id,
        owner_name: profileMap.get(board.owner_id)?.display_name || 'Unknown',
        owner_color: profileMap.get(board.owner_id)?.calendar_color ?? null,
        title: board.title,
        description: board.description,
        category: board.category as MoodBoardCategory,
        created_at: board.created_at,
        updated_at: board.updated_at,
        is_owner: board.owner_id === userId,
        my_role: board.owner_id === userId
            ? 'owner'
            : ((myMembership?.role as MoodBoardRole) || 'viewer'),
        members: members.map(m => {
            const profile = profileMap.get(m.user_id);
            return {
                user_id: m.user_id,
                role: m.role as MoodBoardRole,
                display_name: profile?.display_name || 'Unknown',
                avatar_url: profile?.avatar_url ?? null,
                calendar_color: profile?.calendar_color ?? null,
            };
        }),
        item_count: itemCount,
        preview_images: previewImages,
    };
}

async function fetchMoodBoardProfileMap(userIds: string[]): Promise<Map<string, MoodBoardContact>> {
    const uniqueIds = [...new Set(userIds)];
    const profileMap = new Map<string, MoodBoardContact>();
    if (uniqueIds.length === 0) return profileMap;

    const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url, calendar_color')
        .in('id', uniqueIds);
    if (error) throw new Error(error.message);

    (data || []).forEach((profile: MoodBoardContact) => {
        profileMap.set(profile.id, {
            id: profile.id,
            display_name: profile.display_name,
            avatar_url: profile.avatar_url ?? null,
            calendar_color: profile.calendar_color ?? null,
        });
    });

    return profileMap;
}

/** Pure helper exported for unit testing: collect at most `limit` preview paths per board. */
export function selectPreviewPathsPerBoard(
    items: { board_id: string; preview_path: string }[],
    limit = 4,
): string[] {
    const counts = new Map<string, number>();
    const paths: string[] = [];
    for (const item of items) {
        const count = counts.get(item.board_id) || 0;
        if (count >= limit) continue;
        counts.set(item.board_id, count + 1);
        if (item.preview_path) paths.push(item.preview_path);
    }
    return paths;
}

/**
 * All boards the user owns or is a member of, newest activity first.
 * Each summary carries up to 4 signed preview images for the tile mosaic.
 */
export async function fetchMoodBoards(userId: string): Promise<MoodBoardSummary[]> {
    // RLS filters to boards the user owns or is a member of.
    const { data: boardRows, error: boardsError } = await supabase
        .from('mood_boards')
        .select('*')
        .order('updated_at', { ascending: false });

    if (boardsError) throw new Error(boardsError.message);
    const boards = (boardRows || []) as MoodBoardRow[];
    if (boards.length === 0) return [];

    const boardIds = boards.map(b => b.id);
    const [membersRes, itemsRes] = await Promise.all([
        supabase
            .from('mood_board_members')
            .select('board_id, user_id, role')
            .in('board_id', boardIds),
        supabase
            .from('mood_board_items')
            .select('id, board_id, preview_path, created_at')
            .in('board_id', boardIds)
            .order('created_at', { ascending: false }),
    ]);
    if (membersRes.error) throw new Error(membersRes.error.message);
    if (itemsRes.error) throw new Error(itemsRes.error.message);

    const members = (membersRes.data || []) as MoodBoardMemberRow[];
    const items = (itemsRes.data || []) as MoodBoardPreviewItemRow[];

    const itemsByBoard = new Map<string, MoodBoardPreviewItemRow[]>();
    for (const item of items) {
        const list = itemsByBoard.get(item.board_id) || [];
        list.push(item);
        itemsByBoard.set(item.board_id, list);
    }

    const membersByBoard = new Map<string, MoodBoardMemberRow[]>();
    for (const member of members) {
        const list = membersByBoard.get(member.board_id) || [];
        list.push(member);
        membersByBoard.set(member.board_id, list);
    }

    // Only sign the top 4 preview thumbnails per board (items are already sorted newest first).
    const previewPathsToSign = selectPreviewPathsPerBoard(items, 4);

    const [profileMap, signedUrls] = await Promise.all([
        fetchMoodBoardProfileMap([
            ...members.map(m => m.user_id),
            ...boards.map(b => b.owner_id),
        ]),
        createMoodBoardSignedUrlMap(previewPathsToSign),
    ]);

    return boards.map(board => {
        const boardItems = itemsByBoard.get(board.id) || [];
        const boardMembers = membersByBoard.get(board.id) || [];
        const previewImages: MoodBoardPreviewImage[] = boardItems
            .slice(0, 4)
            .map(item => ({ id: item.id, url: signedUrls.get(item.preview_path) || '' }))
            .filter(image => !!image.url);

        return buildMoodBoardSummary(
            board,
            boardMembers,
            profileMap,
            boardItems.length,
            previewImages,
            userId,
        );
    });
}

/** One board with all pins, vote/comment aggregates and signed preview URLs (full URLs signed lazily). */
export async function fetchMoodBoard(boardId: string, userId: string): Promise<MoodBoardDetail> {
    // Roundtrip 1: board, members and items in parallel.
    const [boardRes, membersRes, itemsRes] = await Promise.all([
        supabase
            .from('mood_boards')
            .select('*')
            .eq('id', boardId)
            .single(),
        supabase
            .from('mood_board_members')
            .select('board_id, user_id, role')
            .eq('board_id', boardId),
        supabase
            .from('mood_board_items')
            .select('*')
            .eq('board_id', boardId)
            .order('created_at', { ascending: false }),
    ]);
    if (boardRes.error) throw new Error(boardRes.error.message);
    if (membersRes.error) throw new Error(membersRes.error.message);
    if (itemsRes.error) throw new Error(itemsRes.error.message);

    const board = boardRes.data as MoodBoardRow;
    const members = (membersRes.data || []) as MoodBoardMemberRow[];
    const items = (itemsRes.data || []) as MoodBoardItemRow[];
    const itemIds = items.map(i => i.id);

    // Roundtrip 2: votes, comments, profiles and preview thumbnail URLs in parallel.
    // Full-size image URLs are signed lazily when PinDetailDialog opens.
    const [votesRes, commentsRes, profileMap, signedUrls] = await Promise.all([
        itemIds.length > 0
            ? supabase.from('mood_board_votes').select('item_id, user_id, value').in('item_id', itemIds)
            : Promise.resolve({ data: [] as MoodBoardVoteRow[], error: null }),
        itemIds.length > 0
            ? supabase.from('mood_board_comments').select('item_id').in('item_id', itemIds)
            : Promise.resolve({ data: [] as { item_id: string }[], error: null }),
        fetchMoodBoardProfileMap([
            ...members.map(m => m.user_id),
            ...items.map(i => i.user_id),
            board.owner_id,
        ]),
        createMoodBoardSignedUrlMap(items.map(i => i.preview_path)),
    ]);
    if (votesRes.error) throw new Error(votesRes.error.message);
    if (commentsRes.error) throw new Error(commentsRes.error.message);

    const votes = (votesRes.data || []) as MoodBoardVoteRow[];
    const commentRows = (commentsRes.data || []) as { item_id: string }[];

    // O(N) vote & comment aggregation via Maps.
    const votesByItem = new Map<string, { up: number; down: number; myVote: MoodBoardVoteValue }>();
    for (const vote of votes) {
        let agg = votesByItem.get(vote.item_id);
        if (!agg) {
            agg = { up: 0, down: 0, myVote: 0 };
            votesByItem.set(vote.item_id, agg);
        }
        if (vote.value === 1) agg.up += 1;
        else if (vote.value === -1) agg.down += 1;
        if (vote.user_id === userId) {
            agg.myVote = vote.value === 1 ? 1 : -1;
        }
    }

    const commentsCountByItem = new Map<string, number>();
    for (const row of commentRows) {
        commentsCountByItem.set(row.item_id, (commentsCountByItem.get(row.item_id) || 0) + 1);
    }

    const itemList: MoodBoardItem[] = items.map(item => {
        const voteAgg = votesByItem.get(item.id) || { up: 0, down: 0, myVote: 0 as MoodBoardVoteValue };
        const uploader = profileMap.get(item.user_id);
        return {
            id: item.id,
            board_id: item.board_id,
            user_id: item.user_id,
            note: item.note,
            link_url: item.link_url,
            price: item.price === null || item.price === undefined ? null : Number(item.price),
            created_at: item.created_at,
            updated_at: item.updated_at,
            uploader_name: uploader?.display_name || 'Unknown',
            uploader_color: uploader?.calendar_color ?? null,
            image_path: item.image_path,
            image_url: null as string | null,
            preview_url: signedUrls.get(item.preview_path) || null,
            up_votes: voteAgg.up,
            down_votes: voteAgg.down,
            my_vote: voteAgg.myVote,
            comments_count: commentsCountByItem.get(item.id) || 0,
        };
    });

    const previewImages: MoodBoardPreviewImage[] = itemList
        .slice(0, 4)
        .filter(item => !!item.preview_url)
        .map(item => ({ id: item.id, url: item.preview_url as string }));

    const summary = buildMoodBoardSummary(
        board,
        members,
        profileMap,
        itemList.length,
        previewImages,
        userId,
    );

    return { board: summary, items: itemList };
}

export async function createMoodBoard(userId: string, input: CreateMoodBoardInput): Promise<MoodBoardSummary> {
    const title = input.title.trim();
    if (!title) throw new Error('Board title is required');

    const { data, error } = await supabase
        .from('mood_boards')
        .insert({
            owner_id: userId,
            title,
            description: input.description?.trim() || null,
            category: input.category || 'other',
        })
        .select()
        .single();
    if (error) throw new Error(error.message);

    return buildMoodBoardSummary(data as MoodBoardRow, [], new Map(), 0, [], userId);
}

export async function updateMoodBoard(
    boardId: string,
    updates: { title?: string; description?: string | null; category?: MoodBoardCategory },
): Promise<void> {
    const patch: Record<string, string | null> = {};
    if (updates.title !== undefined) {
        const title = updates.title.trim();
        if (!title) throw new Error('Board title is required');
        patch.title = title;
    }
    if (updates.description !== undefined) patch.description = updates.description?.trim() || null;
    if (updates.category !== undefined) patch.category = updates.category;
    if (Object.keys(patch).length === 0) return;

    const { error } = await supabase.from('mood_boards').update(patch).eq('id', boardId);
    if (error) throw new Error(error.message);
}

export async function deleteMoodBoard(boardId: string): Promise<void> {
    // Storage first (the owner may delete any object via the storage policy),
    // then the board row (cascades to members/items/comments/votes).
    const { data: items, error: itemsError } = await supabase
        .from('mood_board_items')
        .select('image_path, preview_path')
        .eq('board_id', boardId);
    if (itemsError) throw new Error(itemsError.message);

    await removeMoodBoardFiles(
        ((items || []) as { image_path: string; preview_path: string }[]).flatMap(item => [
            item.image_path,
            item.preview_path,
        ]),
    );

    const { error } = await supabase.from('mood_boards').delete().eq('id', boardId);
    if (error) throw new Error(error.message);
}

export async function addMoodBoardMember(
    boardId: string,
    userId: string,
    role: MoodBoardRole = 'editor',
): Promise<void> {
    const { error } = await supabase
        .from('mood_board_members')
        .upsert({ board_id: boardId, user_id: userId, role }, { onConflict: 'board_id,user_id' });
    if (error) throw new Error(error.message);
}

export async function updateMoodBoardMemberRole(
    boardId: string,
    userId: string,
    role: MoodBoardRole,
): Promise<void> {
    const { error } = await supabase
        .from('mood_board_members')
        .update({ role })
        .eq('board_id', boardId)
        .eq('user_id', userId);
    if (error) throw new Error(error.message);
}

export async function removeMoodBoardMember(boardId: string, userId: string): Promise<void> {
    const { error } = await supabase
        .from('mood_board_members')
        .delete()
        .eq('board_id', boardId)
        .eq('user_id', userId);
    if (error) throw new Error(error.message);
}

/**
 * Compress (WebP full + preview), upload both objects and insert the pin.
 * Returns the new pin id. On any failure nothing is left behind.
 */
export async function uploadMoodBoardItem(
    boardId: string,
    userId: string,
    file: File,
    input: MoodBoardItemInput = {},
): Promise<string> {
    const { full, preview } = await prepareMoodBoardImage(file);
    const itemId = crypto.randomUUID();
    const imagePath = `${boardId}/${userId}/${itemId}.webp`;
    const previewPath = `${boardId}/${userId}/${itemId}-thumb.webp`;

    // Upload full and preview WebP objects in parallel; clean up whichever
    // succeeded if the sibling upload fails.
    const [fullRes, previewRes] = await Promise.all([
        supabase.storage
            .from(MOOD_BOARD_IMAGE_BUCKET)
            .upload(imagePath, full, { contentType: full.type || 'image/webp', upsert: false }),
        supabase.storage
            .from(MOOD_BOARD_IMAGE_BUCKET)
            .upload(previewPath, preview, { contentType: preview.type || 'image/webp', upsert: false }),
    ]);

    if (fullRes.error || previewRes.error) {
        const cleanupPaths: string[] = [];
        if (!fullRes.error) cleanupPaths.push(imagePath);
        if (!previewRes.error) cleanupPaths.push(previewPath);
        if (cleanupPaths.length > 0) await removeMoodBoardFiles(cleanupPaths);
        const msg = fullRes.error?.message || previewRes.error?.message || 'Unknown upload error';
        throw new Error(`Upload failed: ${msg}`);
    }

    const { data, error } = await supabase
        .from('mood_board_items')
        .insert({
            id: itemId,
            board_id: boardId,
            user_id: userId,
            image_path: imagePath,
            preview_path: previewPath,
            note: input.note?.trim() || null,
            link_url: normalizeMoodBoardLink(input.link_url),
            price: input.price ?? null,
        })
        .select('id')
        .single();

    if (error) {
        await removeMoodBoardFiles([imagePath, previewPath]);
        throw new Error(error.message);
    }

    return (data as { id: string }).id;
}

export async function updateMoodBoardItem(itemId: string, updates: MoodBoardItemInput): Promise<void> {
    const patch: Record<string, string | number | null> = {};
    if (updates.note !== undefined) patch.note = updates.note?.trim() || null;
    if (updates.link_url !== undefined) patch.link_url = normalizeMoodBoardLink(updates.link_url);
    if (updates.price !== undefined) patch.price = updates.price ?? null;
    if (Object.keys(patch).length === 0) return;

    const { error } = await supabase.from('mood_board_items').update(patch).eq('id', itemId);
    if (error) throw new Error(error.message);
}

export async function deleteMoodBoardItem(itemId: string): Promise<void> {
    const { data: item, error: fetchError } = await supabase
        .from('mood_board_items')
        .select('image_path, preview_path')
        .eq('id', itemId)
        .single();
    if (fetchError) throw new Error(fetchError.message);

    const paths = item as { image_path: string; preview_path: string };
    await removeMoodBoardFiles([paths.image_path, paths.preview_path]);

    const { error } = await supabase.from('mood_board_items').delete().eq('id', itemId);
    if (error) throw new Error(error.message);
}

/**
 * Set the current user's vote on a pin. Tapping the active thumb again
 * removes the vote. Returns the resulting vote value (0 = removed).
 */
export async function setMoodBoardVote(
    itemId: string,
    userId: string,
    value: -1 | 1,
): Promise<MoodBoardVoteValue> {
    const { data: existing, error: fetchError } = await supabase
        .from('mood_board_votes')
        .select('value')
        .eq('item_id', itemId)
        .eq('user_id', userId)
        .maybeSingle();
    if (fetchError) throw new Error(fetchError.message);

    const existingValue = (existing as { value: number } | null)?.value;

    if (existingValue === value) {
        const { error } = await supabase
            .from('mood_board_votes')
            .delete()
            .eq('item_id', itemId)
            .eq('user_id', userId);
        if (error) throw new Error(error.message);
        return 0;
    }

    const { error } = await supabase
        .from('mood_board_votes')
        .upsert({ item_id: itemId, user_id: userId, value }, { onConflict: 'item_id,user_id' });
    if (error) throw new Error(error.message);
    return value;
}

export async function fetchMoodBoardComments(itemId: string): Promise<MoodBoardComment[]> {
    const { data, error } = await supabase
        .from('mood_board_comments')
        .select('id, item_id, user_id, content, created_at')
        .eq('item_id', itemId)
        .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) return [];

    const comments = data as {
        id: string;
        item_id: string;
        user_id: string;
        content: string;
        created_at: string;
    }[];
    const profileMap = await fetchMoodBoardProfileMap(comments.map(c => c.user_id));

    return comments.map(comment => {
        const author = profileMap.get(comment.user_id);
        return {
            id: comment.id,
            item_id: comment.item_id,
            user_id: comment.user_id,
            content: comment.content,
            created_at: comment.created_at,
            author_name: author?.display_name || 'Unknown',
            author_color: author?.calendar_color ?? null,
        };
    });
}

export async function addMoodBoardComment(itemId: string, userId: string, content: string): Promise<void> {
    const trimmed = content.trim();
    if (!trimmed) throw new Error('Comment must not be empty');

    const { error } = await supabase
        .from('mood_board_comments')
        .insert({ item_id: itemId, user_id: userId, content: trimmed });
    if (error) throw new Error(error.message);
}

export async function deleteMoodBoardComment(commentId: string): Promise<void> {
    const { error } = await supabase.from('mood_board_comments').delete().eq('id', commentId);
    if (error) throw new Error(error.message);
}

/** Accepted contacts of the user, sorted by name — the share-dialog list. */
export async function fetchMoodBoardContacts(userId: string): Promise<MoodBoardContact[]> {
    const relationships = (await fetchRelationships(userId, 'accepted')) as {
        profile?: MoodBoardContact | null;
    }[];
    const seen = new Set<string>();
    const contacts: MoodBoardContact[] = [];

    relationships.forEach(rel => {
        const profile = rel.profile;
        if (!profile || profile.id === userId || seen.has(profile.id)) return;
        seen.add(profile.id);
        contacts.push({
            id: profile.id,
            display_name: profile.display_name,
            avatar_url: profile.avatar_url ?? null,
            calendar_color: profile.calendar_color ?? null,
        });
    });

    return contacts.sort((a, b) => a.display_name.localeCompare(b.display_name));
}

/** Sign a single storage path on demand (e.g. before showing a full image). */
export async function getMoodBoardSignedUrl(
    path: string,
    expiresIn: number = MOOD_BOARD_SIGNED_URL_TTL_SECONDS,
): Promise<string | null> {
    const { data, error } = await supabase.storage
        .from(MOOD_BOARD_IMAGE_BUCKET)
        .createSignedUrl(path, expiresIn);
    if (error) {
        console.error('[MoodBoards] createSignedUrl failed:', error);
        return null;
    }
    return data?.signedUrl || null;
}

