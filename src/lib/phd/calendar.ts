import type { CalendarEvent } from "@/lib/venues/calendar";
import type { OfferStatus } from "@/lib/phd/schedule";
import type { DeadlineKind } from "@/lib/phd/types";

/** Calendar events for the open upcoming deadlines of the given offers. */
export function offerEvents(items: OfferStatus[], kindLabel: Record<DeadlineKind, string>, note: string): CalendarEvent[] {
  return items.flatMap((s) =>
    s.upcoming.map(({ deadline, at }) => {
      const where = [s.offer.university, s.offer.program].filter(Boolean).join(" · ");
      return {
        uid: `phd-${s.offer.id}-${deadline.id}`,
        title: `PhD ${where}: ${deadline.label || kindLabel[deadline.kind]}`,
        at,
        url: s.offer.url,
        description: `${s.offer.supervisor ? `Supervisor: ${s.offer.supervisor}. ` : ""}${note} (${deadline.timezone})`,
      };
    }),
  );
}
