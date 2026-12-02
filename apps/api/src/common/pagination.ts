import type { Paginated, Pagination } from '@af/shared';
export const pageArgs = (p: Pagination) => ({ skip: (p.page - 1) * p.pageSize, take: p.pageSize });
export const paginated = <T>(data: T[], total: number, p: Pagination): Paginated<T> => ({ data, total, page: p.page, pageSize: p.pageSize });
