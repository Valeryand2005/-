import React, { createContext, useContext } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Student, StudentLesson, Payment } from '../types';
import { api } from '../api/client';

interface StudentsContextValue {
  students: Student[];
  isLoading: boolean;
  setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
  updateStudent: (studentId: string, updater: (s: Student) => Student) => void;
  getStudentById: (id: string) => Student | undefined;
  addStudent: (data: Omit<Student, 'id' | 'lessons' | 'payments'>) => Promise<Student>;
  patchStudent: (id: string, patch: Partial<Pick<Student, 'name' | 'avatarColor' | 'contacts' | 'tariff' | 'notes'>>) => void;
  deleteStudent: (id: string) => void;
  addLesson: (studentId: string, data: Omit<StudentLesson, 'id'>) => Promise<StudentLesson>;
  updateLesson: (studentId: string, lessonId: string, patch: Partial<StudentLesson>) => void;
  deleteLesson: (studentId: string, lessonId: string) => void;
  addPayment: (studentId: string, data: Omit<Payment, 'id'>) => Promise<Payment>;
  updatePayment: (studentId: string, paymentId: string, patch: Partial<Payment>) => void;
  deletePayment: (studentId: string, paymentId: string) => void;
}

const StudentsContext = createContext<StudentsContextValue | null>(null);

export const StudentsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();

  const { data: students = [], isLoading } = useQuery({
    queryKey: ['students'],
    queryFn: () => api.get<Student[]>('/students'),
  });

  const addStudentMutation = useMutation({
    mutationFn: (body: Omit<Student, 'id' | 'lessons' | 'payments'>) =>
      api.post<Student>('/students', body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['students'] }),
  });

  const patchStudentMutation = useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Partial<Student>) =>
      api.patch<Student>(`/students/${id}`, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['students'] }),
  });

  const deleteStudentMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/students/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['students'] }),
  });

  const addLessonMutation = useMutation({
    mutationFn: ({ studentId, ...body }: { studentId: string } & Omit<StudentLesson, 'id'>) =>
      api.post<StudentLesson>(`/students/${studentId}/lessons`, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['students'] }),
  });

  const updateLessonMutation = useMutation({
    mutationFn: ({
      studentId,
      lessonId,
      ...body
    }: { studentId: string; lessonId: string } & Partial<StudentLesson>) =>
      api.patch<StudentLesson>(`/students/${studentId}/lessons/${lessonId}`, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['students'] }),
  });

  const deleteLessonMutation = useMutation({
    mutationFn: ({ studentId, lessonId }: { studentId: string; lessonId: string }) =>
      api.delete(`/students/${studentId}/lessons/${lessonId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['students'] }),
  });

  const addPaymentMutation = useMutation({
    mutationFn: ({ studentId, ...body }: { studentId: string } & Omit<Payment, 'id'>) =>
      api.post<Payment>(`/students/${studentId}/payments`, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['students'] }),
  });

  const updatePaymentMutation = useMutation({
    mutationFn: ({
      studentId,
      paymentId,
      ...body
    }: { studentId: string; paymentId: string } & Partial<Payment>) =>
      api.patch<Payment>(`/students/${studentId}/payments/${paymentId}`, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['students'] }),
  });

  const deletePaymentMutation = useMutation({
    mutationFn: ({ studentId, paymentId }: { studentId: string; paymentId: string }) =>
      api.delete(`/students/${studentId}/payments/${paymentId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['students'] }),
  });

  const addStudent = (data: Omit<Student, 'id' | 'lessons' | 'payments'>) =>
    addStudentMutation.mutateAsync(data);

  const patchStudent = (
    id: string,
    patch: Partial<Pick<Student, 'name' | 'avatarColor' | 'contacts' | 'tariff' | 'notes'>>
  ) => {
    patchStudentMutation.mutate({ id, ...patch });
  };

  const updateStudent = (studentId: string, updater: (s: Student) => Student) => {
    const s = students.find((x) => x.id === studentId);
    if (!s) return;
    const next = updater(s);
    patchStudentMutation.mutate({
      id: studentId,
      name: next.name,
      avatarColor: next.avatarColor,
      contacts: next.contacts,
      tariff: next.tariff,
      notes: next.notes,
    });
  };

  const getStudentById = (id: string) => students.find((s) => s.id === id);

  const addLesson = (studentId: string, data: Omit<StudentLesson, 'id'>) =>
    addLessonMutation.mutateAsync({ studentId, ...data });

  const updateLesson = (studentId: string, lessonId: string, patch: Partial<StudentLesson>) => {
    updateLessonMutation.mutate({ studentId, lessonId, ...patch });
  };

  const deleteLesson = (studentId: string, lessonId: string) => {
    deleteLessonMutation.mutate({ studentId, lessonId });
  };

  const addPayment = (studentId: string, data: Omit<Payment, 'id'>) =>
    addPaymentMutation.mutateAsync({ studentId, ...data });

  const updatePayment = (studentId: string, paymentId: string, patch: Partial<Payment>) => {
    updatePaymentMutation.mutate({ studentId, paymentId, ...patch });
  };

  const deletePayment = (studentId: string, paymentId: string) => {
    deletePaymentMutation.mutate({ studentId, paymentId });
  };

  const setStudents: React.Dispatch<React.SetStateAction<Student[]>> = () => {};

  return (
    <StudentsContext.Provider
      value={{
        students,
        isLoading,
        setStudents,
        updateStudent,
        getStudentById,
        addStudent,
        patchStudent,
        deleteStudent: deleteStudentMutation.mutate,
        addLesson,
        updateLesson,
        deleteLesson,
        addPayment,
        updatePayment,
        deletePayment,
      }}
    >
      {children}
    </StudentsContext.Provider>
  );
};

export const useStudents = () => {
  const ctx = useContext(StudentsContext);
  if (!ctx) throw new Error('useStudents must be used within StudentsProvider');
  return ctx;
};
