import { BadRequestException, PipeTransform } from '@nestjs/common';
import type { ZodTypeAny, z } from 'zod';

/** Valida a entrada com o mesmo esquema Zod usado no front-end (@af/shared). */
export class ZodPipe<S extends ZodTypeAny> implements PipeTransform<unknown, z.infer<S>> {
  constructor(private readonly schema: S) {}
  transform(value: unknown): z.infer<S> {
    const r = this.schema.safeParse(value ?? {});
    if (!r.success) {
      throw new BadRequestException({
        message: 'Dados inválidos',
        errors: r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      });
    }
    return r.data;
  }
}
