import { DATA_IMPORTED_ON } from '@/app/lib/product';

/** 札幌市版: データの年度・取り込んだ日・出典。数字を出す画面に必ず置く（2026-12-26 追加） */
export function DataNote({ period, sources }: { period: string; sources: ReadonlyArray<{ title: string; url: string }> }) {
  return <p className="text-xs leading-relaxed text-mirai-text-secondary">
    データの年度：{period}　データを取り込んだ日：{DATA_IMPORTED_ON}　出典：
    {sources.map((s, i) => <span key={s.url}>{i > 0 && '、'}<a href={s.url} target="_blank" rel="noopener noreferrer"
      className="text-primary-accent underline underline-offset-2">{s.title}</a></span>)}
  </p>;
}
