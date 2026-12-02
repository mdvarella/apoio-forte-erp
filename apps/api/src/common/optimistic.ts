import { ConflictException, NotFoundException } from '@nestjs/common';

/** BR-GEN-03: controle otimista. `count === 0` em updateMany(id, version) indica conflito ou ausência. */
export function assertVersionUpdated(count: number, exists: boolean): void {
  if (count === 1) return;
  if (!exists) throw new NotFoundException('Registro não encontrado.');
  throw new ConflictException('Este registro foi alterado por outro usuário. Recarregue a página e tente novamente.');
}
