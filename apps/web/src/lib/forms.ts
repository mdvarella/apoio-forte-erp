import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { toast } from 'sonner';
import { ApiError } from './api';

/** Aplica os erros de validação retornados pela API aos campos do formulário. */
export function applyServerErrors<T extends FieldValues>(e: unknown, setError: UseFormSetError<T>): void {
  if (e instanceof ApiError && e.errors?.length) {
    for (const err of e.errors) setError(err.field as Path<T>, { message: err.message });
    toast.error('Corrija os campos destacados.');
  } else {
    toast.error(e instanceof ApiError ? e.message : 'Falha de comunicação com o servidor.');
  }
}
