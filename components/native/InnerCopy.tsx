import { Fragment } from 'react';

export function renderCopy(text: string) {
  return text.split(/(\[[^\]]+\]\((?:\/[^)]*|https?:[^)]+)\)|\*\*[^*]+\*\*)/g).map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) return <a key={i} href={link[2]}>{link[1]}</a>;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
    return part;
  });
}

export function Copy({text}: {text: string}) {
  return <>{text.split(/\n\s*\n/).filter(Boolean).map((line, i) => <Fragment key={i}><p>{renderCopy(line)}</p></Fragment>)}</>;
}
