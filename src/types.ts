export type EventType = 'UNIVERSITY' | 'LECTURE' | 'LAB' | 'COURSE' | 'TUTORING' | 'PERSONAL' | 'MAFIA' | 'SPORT';

export type RecurrenceType = 'ONCE' | 'WEEKLY';

export interface ScheduleEvent {
  id: string;
  title: string;
  type: EventType;
  start: string; // ISO
  end: string; // ISO
  color?: string;
  comment?: string;
  attendance?: 'PRESENT' | 'ABSENT' | 'UNKNOWN';
  workReport?: string;
  /** Связь с занятием ученика: id ученика и id занятия */
  linkedStudentId?: string;
  linkedLessonId?: string;
  /** Связь с тренировкой: id сессии спорта */
  linkedSportSessionId?: string;
  /** ONCE = один раз на дату, WEEKLY = каждый день недели */
  recurrenceType?: RecurrenceType;
  /** 1 = понедельник … 7 = воскресенье (ISO), только при recurrenceType === 'WEEKLY' */
  dayOfWeek?: number;
  /** Для WEEKLY: посещаемость по датам (YYYY-MM-DD -> PRESENT|ABSENT|UNKNOWN) */
  attendanceOverrides?: Record<string, 'PRESENT' | 'ABSENT' | 'UNKNOWN'>;
  /** Для WEEKLY: отменённые вхождения (массив YYYY-MM-DD) */
  cancelledOccurrences?: string[];
  /** Для WEEKLY: перенесённые вхождения (массив YYYY-MM-DD) — показываем с пометкой «Перенесено» */
  rescheduledOccurrences?: string[];
}

export type DeadlineStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';

export interface DeadlineTask {
  id: string;
  title: string;
  done: boolean;
}

export interface Deadline {
  id: string;
  subject: string;
  title: string;
  dueAt: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  status: DeadlineStatus;
  description?: string;
  category?: 'Работа' | 'Личное';
  tasks?: DeadlineTask[];
}

export interface StudentLesson {
  id: string;
  date: string;
  topic: string;
  homework?: string;
  controlWork?: string;
  testScore?: number;
  /** Массив номеров решённых заданий (1-27). Задания 26 и 27 весят по 2 первичных балла */
  solvedTasks?: number[];
  topicComment?: string;
  studentComment?: string;
  status: 'PLANNED' | 'DONE' | 'RESCHEDULED' | 'CANCELLED';
}

export interface Payment {
  id: string;
  date: string;
  amount: number;
  status: 'PAID' | 'PENDING';
}

export interface Student {
  id: string;
  name: string;
  avatarColor: string;
  contacts: string;
  tariff: string;
  notes?: string;
  lessons: StudentLesson[];
  payments: Payment[];
}

export interface SportSession {
  id: string;
  date: string;
  title: string;
  durationHours: number;
  /** null = не отмечено, true = посетил, false = не посетил */
  attended: boolean | null;
}

export interface KBJUEntry {
  id: string;
  date: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
}

export interface SalaryEntry {
  id: string;
  date: string;
  amount: number;
  source: string;
}

export interface Expense {
  id: string;
  date: string;
  amount: number;
  description: string;
}
