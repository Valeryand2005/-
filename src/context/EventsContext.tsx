import React, { createContext, useContext } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ScheduleEvent } from '../types';
import { api } from '../api/client';

type EventPatch = Partial<
  Pick<
    ScheduleEvent,
    | 'type'
    | 'start'
    | 'end'
    | 'title'
    | 'color'
    | 'comment'
    | 'attendance'
    | 'recurrenceType'
    | 'dayOfWeek'
    | 'attendanceOverrides'
    | 'cancelledOccurrences'
    | 'rescheduledOccurrences'
  > & { dayOfWeek?: number | null }
>;

interface EventsContextValue {
  events: ScheduleEvent[];
  isLoading: boolean;
  setEvents: React.Dispatch<React.SetStateAction<ScheduleEvent[]>>;
  updateAttendance: (
    eventId: string,
    attendance: 'PRESENT' | 'ABSENT' | 'UNKNOWN',
    occurrenceDate?: string,
    currentOverrides?: Record<string, 'PRESENT' | 'ABSENT' | 'UNKNOWN'>
  ) => void;
  deleteEvent: (eventId: string, occurrenceDate?: string, currentCancelled?: string[]) => void;
  addEvent: (event: Omit<ScheduleEvent, 'id'> | ScheduleEvent) => Promise<ScheduleEvent | void>;
  updateEvent: (eventId: string, patch: EventPatch) => void;
}

const EventsContext = createContext<EventsContextValue | null>(null);

export const EventsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: () => api.get<ScheduleEvent[]>('/events'),
  });

  const addMutation = useMutation({
    mutationFn: (body: Omit<ScheduleEvent, 'id'>) =>
      api.post<ScheduleEvent>('/events', body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Record<string, unknown>) =>
      api.patch<ScheduleEvent>(`/events/${id}`, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/events/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });

  const updateAttendance = (
    eventId: string,
    attendance: 'PRESENT' | 'ABSENT' | 'UNKNOWN',
    occurrenceDate?: string,
    currentOverrides?: Record<string, 'PRESENT' | 'ABSENT' | 'UNKNOWN'>
  ) => {
    if (occurrenceDate != null) {
      updateMutation.mutate({
        id: eventId,
        attendanceOverrides: { ...(currentOverrides ?? {}), [occurrenceDate]: attendance },
      });
    } else {
      updateMutation.mutate({ id: eventId, attendance });
    }
  };

  const deleteEvent = (eventId: string, occurrenceDate?: string, currentCancelled?: string[]) => {
    if (occurrenceDate != null) {
      const prev = currentCancelled ?? [];
      const next = prev.includes(occurrenceDate) ? prev : [...prev, occurrenceDate];
      updateMutation.mutate({ id: eventId, cancelledOccurrences: next });
    } else {
      deleteMutation.mutate(eventId);
    }
  };

  const addEvent = async (event: Omit<ScheduleEvent, 'id'> | ScheduleEvent) => {
    const { id: _id, ...body } = event as ScheduleEvent;
    const created = await addMutation.mutateAsync(body as Omit<ScheduleEvent, 'id'>);
    return created;
  };

  const updateEvent = (eventId: string, patch: EventPatch) => {
    updateMutation.mutate({ id: eventId, ...patch });
  };

  const setEvents: React.Dispatch<React.SetStateAction<ScheduleEvent[]>> = () => {
    // No-op for compatibility; updates go through updateEvent/deleteEvent/addEvent
  };

  return (
    <EventsContext.Provider
      value={{
        events,
        isLoading,
        setEvents,
        updateAttendance,
        deleteEvent,
        addEvent,
        updateEvent,
      }}
    >
      {children}
    </EventsContext.Provider>
  );
};

export const useEvents = () => {
  const ctx = useContext(EventsContext);
  if (!ctx) throw new Error('useEvents must be used within EventsProvider');
  return ctx;
};
