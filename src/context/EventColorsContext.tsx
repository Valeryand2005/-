import React, { createContext, useContext, useCallback, useMemo, useState } from 'react';
import { EventType } from '../types';

const STORAGE_KEY = 'eventTypeColors';

const defaultColors: Record<EventType, string> = {
  UNIVERSITY: '#6366F1',
  LECTURE: '#2563EB',
  LAB: '#0D9488',
  COURSE: '#8B5CF6',
  TUTORING: '#F59E0B',
  PERSONAL: '#EC4899',
  MAFIA: '#B91C1C',
  SPORT: '#15803D'
};

function loadColors(): Record<EventType, string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...defaultColors };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const result = { ...defaultColors };
    for (const key of Object.keys(defaultColors) as EventType[]) {
      const v = parsed[key];
      if (typeof v === 'string' && v.trim() !== '') result[key] = v;
    }
    return result;
  } catch {
    return { ...defaultColors };
  }
}

function saveColors(colors: Record<EventType, string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(colors));
  } catch {
    // ignore
  }
}

interface EventColorsContextValue {
  colors: Record<EventType, string>;
  setColor: (type: EventType, value: string) => void;
  setColors: (next: Record<EventType, string>) => void;
  resetColors: () => void;
  defaultColors: Record<EventType, string>;
}

const EventColorsContext = createContext<EventColorsContextValue | null>(null);

export const EventColorsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [colors, setColorsState] = useState<Record<EventType, string>>(() => loadColors());

  const setColor = useCallback((type: EventType, value: string) => {
    setColorsState((prev) => {
      const next = { ...prev, [type]: value };
      saveColors(next);
      return next;
    });
  }, []);

  const setColors = useCallback((next: Record<EventType, string>) => {
    const merged = { ...defaultColors, ...next };
    saveColors(merged);
    setColorsState(merged);
  }, []);

  const resetColors = useCallback(() => {
    saveColors(defaultColors);
    setColorsState({ ...defaultColors });
  }, []);

  const value = useMemo(
    () => ({
      colors,
      setColor,
      setColors,
      resetColors,
      defaultColors
    }),
    [colors, setColor, setColors, resetColors]
  );

  return (
    <EventColorsContext.Provider value={value}>
      {children}
    </EventColorsContext.Provider>
  );
};

export const useEventColors = () => {
  const ctx = useContext(EventColorsContext);
  if (!ctx) throw new Error('useEventColors must be used within EventColorsProvider');
  return ctx;
};




