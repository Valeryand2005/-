import React, { createContext, useContext } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SportSession, KBJUEntry } from '../types';
import { api } from '../api/client';

interface SportsContextValue {
  sessions: SportSession[];
  kbjuEntries: KBJUEntry[];
  isLoadingSessions: boolean;
  isLoadingKBJU: boolean;
  setSessions: React.Dispatch<React.SetStateAction<SportSession[]>>;
  toggleAttendance: (sessionId: string) => void;
  updateSession: (sessionId: string, patch: Partial<Pick<SportSession, 'attended' | 'date' | 'title' | 'durationHours'>>) => void;
  addSession: (session: Omit<SportSession, 'id'>) => Promise<SportSession>;
  deleteSession: (sessionId: string) => Promise<void>;
  addKBJU: (entry: Omit<KBJUEntry, 'id'>) => void;
}

const SportsContext = createContext<SportsContextValue | null>(null);

export const SportsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();

  const { data: sessions = [], isLoading: isLoadingSessions } = useQuery({
    queryKey: ['sports', 'sessions'],
    queryFn: () => api.get<SportSession[]>('/sports/sessions'),
    staleTime: 0, // Всегда считать данные устаревшими, чтобы обновлять при каждом запросе
  });

  const { data: kbjuEntries = [], isLoading: isLoadingKBJU } = useQuery({
    queryKey: ['sports', 'kbju'],
    queryFn: () => api.get<KBJUEntry[]>('/sports/kbju'),
  });

  const updateSessionMutation = useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Partial<SportSession>) =>
      api.patch<SportSession>(`/sports/sessions/${id}`, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sports', 'sessions'] }),
  });

  const addSessionMutation = useMutation({
    mutationFn: (body: Omit<SportSession, 'id'>) =>
      api.post<SportSession>('/sports/sessions', body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sports', 'sessions'] }),
  });

  const deleteSessionMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/sports/sessions/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sports', 'sessions'] }),
  });

  const addKBJUMutation = useMutation({
    mutationFn: (body: Omit<KBJUEntry, 'id'>) =>
      api.post<KBJUEntry>('/sports/kbju', body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sports', 'kbju'] }),
  });

  const toggleAttendance = (sessionId: string) => {
    const s = sessions.find((x) => x.id === sessionId);
    if (!s) return;
    updateSessionMutation.mutate({ id: sessionId, attended: !s.attended });
  };

  const addSession = async (session: Omit<SportSession, 'id'>) => {
    return addSessionMutation.mutateAsync(session);
  };

  const deleteSession = async (sessionId: string) => {
    await deleteSessionMutation.mutateAsync(sessionId);
  };

  const updateSession = (
    sessionId: string,
    patch: Partial<Pick<SportSession, 'attended' | 'date' | 'title' | 'durationHours'>>
  ) => {
    updateSessionMutation.mutate({ id: sessionId, ...patch });
  };

  const addKBJU = (entry: Omit<KBJUEntry, 'id'>) => {
    addKBJUMutation.mutate(entry);
  };

  const setSessions: React.Dispatch<React.SetStateAction<SportSession[]>> = () => {};

  return (
    <SportsContext.Provider
      value={{
        sessions,
        kbjuEntries,
        isLoadingSessions,
        isLoadingKBJU,
        setSessions,
        toggleAttendance,
        updateSession,
        addSession,
        deleteSession,
        addKBJU,
      }}
    >
      {children}
    </SportsContext.Provider>
  );
};

export const useSports = () => {
  const ctx = useContext(SportsContext);
  if (!ctx) throw new Error('useSports must be used within SportsProvider');
  return ctx;
};
