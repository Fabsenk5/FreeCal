import { CalendarPlus } from 'lucide-react';
import type { EventWithAttendees } from '@/lib/api';
import type { CalendarEvent } from '@/data/mockData';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EventCard } from '@/components/calendar/EventCard';
import { EventComments } from '@/components/calendar/EventComments';
import { EventChecklist } from '@/components/calendar/EventChecklist';
import { cn } from '@/lib/utils';

type MyAttendanceStatus = 'pending' | 'declined' | null;

interface EventDetailsDialogProps {
  event: (EventWithAttendees & { isBirthdayEvent?: boolean }) | undefined;
  calendarEvent: (CalendarEvent & { isBirthdayEvent?: boolean }) | null;
  status: MyAttendanceStatus;
  canEdit: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShareToiOS: () => void;
  onEdit: () => void;
  onDeleteDirect: () => void;
  onRequestDeleteRecurring: () => void;
  showDeleteDialog: boolean;
  onShowDeleteDialogChange: (open: boolean) => void;
  onExcludeOccurrence: () => void;
  onDeleteSeries: () => void;
}

export function EventDetailsDialog({
  event,
  calendarEvent,
  status,
  canEdit,
  open,
  onOpenChange,
  onShareToiOS,
  onEdit,
  onDeleteDirect,
  onRequestDeleteRecurring,
  showDeleteDialog,
  onShowDeleteDialogChange,
  onExcludeOccurrence,
  onDeleteSeries,
}: EventDetailsDialogProps) {
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-[90%] rounded-xl">
          <DialogHeader>
            <DialogTitle>Event Details</DialogTitle>
          </DialogHeader>
          {event && calendarEvent && (
            <div className="space-y-4">
              <Tabs defaultValue="info" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="info">Info</TabsTrigger>
                  <TabsTrigger value="checklist">Checklist</TabsTrigger>
                  <TabsTrigger value="comments">Comments</TabsTrigger>
                </TabsList>

                <TabsContent value="info" className="space-y-4">
                  {status && (
                    <div className="flex items-center gap-2">
                      <Badge variant={status === 'pending' ? 'outline' : 'secondary'}>
                        {status === 'pending' ? 'Pending' : 'Declined'}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {status === 'pending'
                          ? 'You have not responded to this invitation yet.'
                          : 'You declined this invitation.'}
                      </span>
                    </div>
                  )}
                  <div className={cn(
                    status === 'pending' && 'opacity-70',
                    status === 'declined' && 'opacity-50'
                  )}>
                    <EventCard event={calendarEvent} />
                  </div>
                  <div className="flex gap-2">
                    <Button className="flex-1" variant="outline" onClick={onShareToiOS}>
                      <CalendarPlus className="w-4 h-4 mr-2" />
                      Add to iOS Calendar
                    </Button>
                    {canEdit && (
                      <>
                        <Button className="flex-1" variant="outline" onClick={onEdit}>
                          Edit
                        </Button>
                        <Button
                          className="flex-1"
                          variant="destructive"
                          onClick={() => {
                            if (event._originalEventId) onRequestDeleteRecurring();
                            else onDeleteDirect();
                          }}
                        >
                          Delete
                        </Button>
                      </>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="checklist">
                  <EventChecklist eventId={event._originalEventId || event.id} />
                </TabsContent>

                <TabsContent value="comments">
                  <EventComments eventId={event._originalEventId || event.id} />
                </TabsContent>
              </Tabs>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteDialog} onOpenChange={onShowDeleteDialogChange}>
        <DialogContent className="max-w-[90%] rounded-xl">
          <DialogHeader>
            <DialogTitle>Delete Recurring Event</DialogTitle>
            <DialogDescription>
              This event is part of a recurring series. What would you like to delete?
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 pt-2">
            <Button variant="outline" onClick={onExcludeOccurrence}>
              This occurrence only
            </Button>
            <Button variant="destructive" onClick={onDeleteSeries}>
              Entire series
            </Button>
            <Button variant="ghost" onClick={() => onShowDeleteDialogChange(false)}>
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
