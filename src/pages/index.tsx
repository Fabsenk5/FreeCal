import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { BottomNav } from '@/components/calendar/BottomNav';
import { CalendarView } from './CalendarView';
import { EventWithAttendees } from '@/hooks/useEvents';
import { useShoppingLists } from '@/hooks/useShopping';
import { useRelationshipRequests } from '@/hooks/useRelationshipRequests';
import { supabase } from '@/lib/supabase';

// Lazy-load secondary tabs so the initial calendar bundle stays lean.
const CreateEvent = lazy(() => import('./CreateEvent').then(m => ({ default: m.CreateEvent })));
const WorldMap = lazy(() => import('./WorldMap').then(m => ({ default: m.WorldMap })));
const Shopping = lazy(() => import('./Shopping'));
const Features = lazy(() => import('./Features'));
const Profile = lazy(() => import('./Profile').then(m => ({ default: m.Profile })));

const TabFallback = () => (
  <div className="flex flex-col h-screen bg-background items-center justify-center">
    <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
    <p className="text-muted-foreground">Loading...</p>
  </div>
);

type ActiveTab = 'calendar' | 'create' | 'worldmap' | 'shopping' | 'features' | 'profile';

const VALID_TABS: ActiveTab[] = ['calendar', 'create', 'worldmap', 'shopping', 'features', 'profile'];

function Index() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('calendar');
  const [hasVisitedShopping, setHasVisitedShopping] = useState(false);
  const [eventToEdit, setEventToEdit] = useState<EventWithAttendees | null>(null);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<Date | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const deepLinkHandledRef = useRef(false);
  const { lists: shoppingLists } = useShoppingLists();
  const { pendingRequests } = useRelationshipRequests();
  const totalOpenShopping = shoppingLists.reduce((sum, l) => sum + (l.open_count || 0), 0);
  const pendingRequestsCount = pendingRequests.length;

  useEffect(() => {
    if (activeTab === 'shopping') setHasVisitedShopping(true);
  }, [activeTab]);

  const handleEditEvent = (event: EventWithAttendees) => {
    console.log('Index: Setting event to edit:', event);
    setEventToEdit(event);
    setSelectedCalendarDate(null); // Clear selected date when editing
    setActiveTab('create');
  };

  const handleEventSaved = (savedEvent?: { start_time: string }) => {
    setEventToEdit(null);
    // The calendar tab remounts with the cached events query; without
    // invalidation React Query serves the pre-edit data while it is still
    // fresh (staleTime 60s), so a just-saved event appeared unchanged.
    void queryClient.invalidateQueries({ queryKey: ['events'] });
    if (savedEvent) {
      setSelectedCalendarDate(new Date(savedEvent.start_time));
    } else {
      setSelectedCalendarDate(null);
    }
    setActiveTab('calendar');
  };

  const handleCalendarDateChange = (date: Date | null) => {
    setSelectedCalendarDate(date);
  };

  const handleQuickCreate = (date: Date) => {
    setSelectedCalendarDate(date);
    setActiveTab('create');
  };

  // Deep-linking: handle eventId and tab query params once on mount
  useEffect(() => {
    if (deepLinkHandledRef.current) return;
    deepLinkHandledRef.current = true;

    const eventId = searchParams.get('eventId');
    const tab = searchParams.get('tab');

    if (eventId) {
      // Load the event from supabase and open it for editing
      (async () => {
        try {
          const { data: event } = await supabase
            .from('events')
            .select('*')
            .eq('id', eventId)
            .single();

          if (event) {
            // Fetch attendees and viewers
            const [attendeesResult, viewersResult] = await Promise.all([
              supabase.from('event_attendees').select('*').eq('event_id', eventId),
              supabase.from('event_viewers').select('user_id').eq('event_id', eventId),
            ]);

            const attendees = attendeesResult.data || [];
            const viewers = viewersResult.data || [];

            const eventWithAttendees: EventWithAttendees = {
              ...event,
              attendees: attendees.map(a => a.user_id),
              attendees_details: attendees.map(a => ({
                userId: a.user_id,
                status: a.status as 'pending' | 'accepted' | 'declined',
              })),
              viewers: viewers.map(v => v.user_id),
            };

            handleEditEvent(eventWithAttendees);
          }
        } catch (e) {
          console.error('Deep-link: failed to load event', e);
        }

        // Clean up the URL param
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('eventId');
        setSearchParams(nextParams, { replace: true });
      })();
    }

    if (tab) {
      // Legacy deep links (?tab=freetime, ?tab=boards) land on the Features hub.
      const legacyTab = tab === 'freetime' || tab === 'boards' ? 'features' : tab;
      if (VALID_TABS.includes(legacyTab as ActiveTab)) {
        setActiveTab(legacyTab as ActiveTab);
      }
      // Clean up the URL param
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('tab');
      setSearchParams(nextParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Tab-switch requests from embedded pages (e.g. the Free Time Finder's
  // "create from slot" flow dispatches 'freecal:switch-tab')
  useEffect(() => {
    const handleSwitchTab = (e: Event) => {
      const tab = (e as CustomEvent<{ tab?: string }>).detail?.tab;
      if (tab && VALID_TABS.includes(tab as ActiveTab)) {
        setActiveTab(tab as ActiveTab);
      }
    };
    window.addEventListener('freecal:switch-tab', handleSwitchTab);
    return () => window.removeEventListener('freecal:switch-tab', handleSwitchTab);
  }, []);

  const renderSecondaryTab = () => {
    switch (activeTab) {
      case 'create':
        return <CreateEvent eventToEdit={eventToEdit} onEventSaved={handleEventSaved} initialDate={selectedCalendarDate} />;
      case 'worldmap':
        return <WorldMap />;
      case 'shopping':
        return null;
      case 'features':
        return <Features />;
      case 'profile':
        return <Profile />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Keep CalendarView mounted so selected month, date and scroll position survive tab switches. */}
      <div className={activeTab === 'calendar' ? undefined : 'hidden'}>
        <CalendarView
          onEditEvent={handleEditEvent}
          onSelectedDateChange={handleCalendarDateChange}
          onQuickCreate={handleQuickCreate}
          initialDate={selectedCalendarDate}
        />
      </div>
      {/* Keep Shopping mounted after first visit so Realtime stays connected across tab switches. */}
      {hasVisitedShopping && (
        <div className={activeTab === 'shopping' ? undefined : 'hidden'}>
          <Suspense fallback={<TabFallback />}>
            <Shopping />
          </Suspense>
        </div>
      )}
      {activeTab !== 'calendar' && activeTab !== 'shopping' && (
        <Suspense fallback={<TabFallback />}>
          {renderSecondaryTab()}
        </Suspense>
      )}
      <BottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        shoppingBadge={totalOpenShopping}
        profileBadge={pendingRequestsCount}
      />
    </div>
  );
}

export default Index;
