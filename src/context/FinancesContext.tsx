import React, { createContext, useContext } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SalaryEntry, Expense } from '../types';
import { api } from '../api/client';

interface FinancesContextValue {
  salaryEntries: SalaryEntry[];
  expenses: Expense[];
  isLoadingSalary: boolean;
  isLoadingExpenses: boolean;
  addSalary: (entry: Omit<SalaryEntry, 'id'>) => void;
  addExpense: (expense: Omit<Expense, 'id'>) => void;
  updateSalary: (id: string, patch: Partial<Omit<SalaryEntry, 'id'>>) => void;
  updateExpense: (id: string, patch: Partial<Omit<Expense, 'id'>>) => void;
  deleteSalary: (id: string) => void;
  deleteExpense: (id: string) => void;
}

const FinancesContext = createContext<FinancesContextValue | null>(null);

export const FinancesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();

  const { data: salaryEntries = [], isLoading: isLoadingSalary } = useQuery({
    queryKey: ['finances', 'salary'],
    queryFn: () => api.get<SalaryEntry[]>('/finances/salary'),
  });

  const { data: expenses = [], isLoading: isLoadingExpenses } = useQuery({
    queryKey: ['finances', 'expenses'],
    queryFn: () => api.get<Expense[]>('/finances/expenses'),
  });

  const addSalaryMutation = useMutation({
    mutationFn: (body: Omit<SalaryEntry, 'id'>) =>
      api.post<SalaryEntry>('/finances/salary', body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finances', 'salary'] }),
  });

  const addExpenseMutation = useMutation({
    mutationFn: (body: Omit<Expense, 'id'>) =>
      api.post<Expense>('/finances/expenses', body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finances', 'expenses'] }),
  });

  const updateSalaryMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Omit<SalaryEntry, 'id'>> }) =>
      api.patch<SalaryEntry>(`/finances/salary/${id}`, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finances', 'salary'] }),
  });

  const updateExpenseMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Omit<Expense, 'id'>> }) =>
      api.patch<Expense>(`/finances/expenses/${id}`, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finances', 'expenses'] }),
  });

  const deleteSalaryMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/finances/salary/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finances', 'salary'] }),
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/finances/expenses/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finances', 'expenses'] }),
  });

  const addSalary = (entry: Omit<SalaryEntry, 'id'>) => {
    addSalaryMutation.mutate(entry);
  };

  const addExpense = (expense: Omit<Expense, 'id'>) => {
    addExpenseMutation.mutate(expense);
  };

  const deleteSalary = (id: string) => {
    deleteSalaryMutation.mutate(id);
  };

  const updateSalary = (id: string, patch: Partial<Omit<SalaryEntry, 'id'>>) => {
    updateSalaryMutation.mutate({ id, patch });
  };

  const updateExpense = (id: string, patch: Partial<Omit<Expense, 'id'>>) => {
    updateExpenseMutation.mutate({ id, patch });
  };

  const deleteExpense = (id: string) => {
    deleteExpenseMutation.mutate(id);
  };

  return (
    <FinancesContext.Provider
      value={{
        salaryEntries,
        expenses,
        isLoadingSalary,
        isLoadingExpenses,
        addSalary,
        addExpense,
        updateSalary,
        updateExpense,
        deleteSalary,
        deleteExpense,
      }}
    >
      {children}
    </FinancesContext.Provider>
  );
};

export const useFinances = () => {
  const ctx = useContext(FinancesContext);
  if (!ctx) throw new Error('useFinances must be used within FinancesProvider');
  return ctx;
};



