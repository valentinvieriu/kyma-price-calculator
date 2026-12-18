import { createContext, useContext } from 'react';

export const FieldContext = createContext<{
  htmlFor?: string;
  label: string;
  description?: string;
} | null>(null);

// A compound field can contain both a picker and a separately named editor.
export function useField(id?: string) {
  const field = useContext(FieldContext);
  return id && field?.htmlFor === id ? field : null;
}
