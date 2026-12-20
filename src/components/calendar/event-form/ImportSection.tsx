import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ImportMethodDialog } from '@/components/calendar/ImportMethodDialog';
import { ScreenshotImportDialog } from '@/components/calendar/ScreenshotImportDialog';
import { NativeCalendarImport } from '@/components/calendar/NativeCalendarImport';
import { parseMultipleICS, type ParsedEvent } from '@/utils/icsParser';
import type { OCREventData } from '@/utils/calendarOCR';
import { isNativeApp } from '@/lib/nativeBridge';

interface ImportSectionProps {
  onImportParsedEvent: (parsed: ParsedEvent) => void;
  onImportOCR: (data: OCREventData) => void;
}

/** Header trigger + all import dialogs (ICS, multi-event ICS picker, OCR, native iOS). */
export function ImportSection({ onImportParsedEvent, onImportOCR }: ImportSectionProps) {
  const icsFileInputRef = useRef<HTMLInputElement>(null);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [showScreenshotDialog, setShowScreenshotDialog] = useState(false);
  const [showNativeImportDialog, setShowNativeImportDialog] = useState(false);
  const [pendingImports, setPendingImports] = useState<ParsedEvent[] | null>(null);
  const [selectedImportIndex, setSelectedImportIndex] = useState(0);

  const handleImportCalendar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;

    try {
      const content = await file.text();
      const parsedEvents = parseMultipleICS(content);

      if (parsedEvents.length === 0) {
        toast.error('Could not parse calendar file', {
          description: 'Please make sure the file is a valid ICS file.',
        });
        return;
      }

      if (parsedEvents.length === 1) {
        onImportParsedEvent(parsedEvents[0]);
      } else {
        setPendingImports(parsedEvents);
        setSelectedImportIndex(0);
      }
    } catch (error) {
      console.error('Error importing calendar:', error);
      toast.error('Error importing calendar', {
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    }

    e.currentTarget.value = '';
  };

  const handlePickImport = () => {
    if (!pendingImports || !pendingImports[selectedImportIndex]) return;
    const parsed = pendingImports[selectedImportIndex];
    setPendingImports(null);
    onImportParsedEvent(parsed);
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowImportDialog(true)}
          className="flex items-center gap-1"
        >
          <Upload className="w-4 h-4" />
          <span className="text-xs">Import</span>
        </Button>
        <input
          ref={icsFileInputRef}
          type="file"
          accept=".ics,.ical,.ifb,.icalendar"
          onChange={handleImportCalendar}
          className="hidden"
        />
      </div>

      <ImportMethodDialog
        open={showImportDialog}
        onOpenChange={setShowImportDialog}
        onSelectOCR={() => setShowScreenshotDialog(true)}
        onSelectICS={() => icsFileInputRef.current?.click()}
        showNative={isNativeApp()}
        onSelectNative={() => setShowNativeImportDialog(true)}
      />

      <NativeCalendarImport
        open={showNativeImportDialog}
        onOpenChange={setShowNativeImportDialog}
        onImport={onImportParsedEvent}
      />

      <Dialog open={!!pendingImports} onOpenChange={(open) => !open && setPendingImports(null)}>
        <DialogContent className="max-w-[90%] rounded-xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Select Event to Import</DialogTitle>
            <DialogDescription>
              This calendar file contains {pendingImports?.length} events. Choose the one you want to import — its
              details will be pre-filled into the form below.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            {pendingImports?.map((evt, index) => (
              <label
                key={`${evt.title}-${index}`}
                className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 cursor-pointer text-sm ${
                  index === selectedImportIndex ? 'border-primary bg-primary/5' : 'border-border'
                }`}
              >
                <input
                  type="radio"
                  name="ics-event-pick"
                  className="mt-0.5 accent-primary"
                  checked={index === selectedImportIndex}
                  onChange={() => setSelectedImportIndex(index)}
                />
                <span className="min-w-0">
                  <span className="block font-medium truncate">{evt.title || '(Untitled event)'}</span>
                  <span className="block text-xs text-muted-foreground">
                    {evt.startDate}
                    {evt.startTime ? ` · ${evt.startTime}` : ' · All day'}
                    {evt.isTentative ? ' · Tentative' : ''}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <div className="flex gap-2 pt-2">
            <Button className="flex-1" onClick={handlePickImport}>
              Import Selected
            </Button>
            <Button variant="outline" onClick={() => setPendingImports(null)}>
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ScreenshotImportDialog
        open={showScreenshotDialog}
        onOpenChange={setShowScreenshotDialog}
        onImportSuccess={onImportOCR}
      />
    </>
  );
}
