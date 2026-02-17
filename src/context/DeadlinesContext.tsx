import React, { createContext, useContext } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Deadline } from '../types';
import { api } from '../api/client';

interface DeadlinesContextValue {
  deadlines: Deadline[];
  isLoading: boolean;
  setDeadlines: React.Dispatch<React.SetStateAction<Deadline[]>>;
  addDeadline: (d: Omit<Deadline, 'id'>) => Promise<Deadline>;
  updateDeadline: (id: string, patch: Partial<Deadline>) => void;
  deleteDeadline: (id: string) => void;
  toggleDeadlineStatus: (id: string) => void;
}

const DeadlinesContext = createContext<DeadlinesContextValue | null>(null);

export const DeadlinesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();

  const { data: deadlines = [], isLoading } = useQuery({
    queryKey: ['deadlines'],
    queryFn: () => api.get<Deadline[]>('/deadlines'),
  });

  const addMutation = useMutation({
    mutationFn: (body: Omit<Deadline, 'id'>) => api.post<Deadline>('/deadlines', body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['deadlines'] }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Partial<Deadline>) =>
      api.patch<Deadline>(`/deadlines/${id}`, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['deadlines'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/deadlines/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['deadlines'] }),
  });

  const addDeadline = async (d: Omit<Deadline, 'id'>) => {
    return addMutation.mutateAsync(d);
  };

  const updateDeadline = (id: string, patch: Partial<Deadline>) => {
    updateMutation.mutate({ id, ...patch });
  };

  const deleteDeadline = (id: string) => {
    deleteMutation.mutate(id);
  };

  const toggleDeadlineStatus = (id: string) => {
    const d = deadlines.find((x) => x.id === id);
    if (!d) return;
    updateDeadline(id, { status: d.status === 'DONE' ? 'TODO' : 'DONE' });
  };

  const setDeadlines: React.Dispatch<React.SetStateAction<Deadline[]>> = () => {};

  return (
    <DeadlinesContext.Provider
      value={{
        deadlines,
        isLoading,
        setDeadlines,
        addDeadline,
        updateDeadline,
        deleteDeadline,
        toggleDeadlineStatus,
      }}
    >
      {children}
    </DeadlinesContext.Provider>
  );
};

export const useDeadlines = () => {
  const ctx = useContext(DeadlinesContext);
  if (!ctx) throw new Error('useDeadlines must be used within DeadlinesProvider');
  return ctx;
};
