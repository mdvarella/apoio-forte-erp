const IGNORED = new Set(['updatedAt', 'createdAt', 'version', 'updatedById', 'createdById', 'organizationId', 'id']);

const show = (v: unknown): string => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));

/** Exibe apenas os campos alterados entre "antes" e "depois". */
export function ChangeDiff({ before, after }: { before?: unknown; after?: unknown }) {
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => !IGNORED.has(k) && JSON.stringify(b[k]) !== JSON.stringify(a[k]));
  if (!before || !keys.length) return null;
  return (
    <table className="mt-1 w-full text-xs">
      <tbody>
        {keys.map((k) => (
          <tr key={k} className="align-top">
            <td className="w-1/4 py-0.5 pr-2 font-mono text-muted-foreground">{k}</td>
            <td className="py-0.5 pr-2 text-alert line-through">{show(b[k])}</td>
            <td className="py-0.5 text-ok">{show(a[k])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
