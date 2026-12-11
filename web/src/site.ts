/// <reference types="vite/client" />
import { ArrowLeft, ArrowUpRight, ChevronDown, createIcons } from 'lucide';
import './style.css';

type Release = {
  tag_name: string;
  name: string;
  html_url?: string;
  published_at: string;
  body: string;
};

const target = document.querySelector<HTMLDivElement>('#release-list');
const preview = new URLSearchParams(location.search).has('preview');
const previewReleases: Release[] = [
  {
    tag_name: 'fluxer-bot-v0.2.0',
    name: 'fluxer-bot 0.2.0',
    html_url: 'https://github.com/ilyeshdz/base/pull/4',
    published_at: '2026-12-10T12:00:00Z',
    body: [
      '### Features',
      '* add automod and configurable presence ([9e46d97](https://github.com/ilyeshdz/base/commit/9e46d977899559cae3a6d234b53c3ec1e16554cb))',
      '* add module-based reaction help ([9d6927a](https://github.com/ilyeshdz/base/commit/9d6927a160928846c7850e3bf155f3dd7361308b))',
      '* add per-server settings and searchable help ([6f2b292](https://github.com/ilyeshdz/base/commit/6f2b29287b2c71db27f518e19b4190ffaca7324b))',
      '* add ping response embed ([52f9fba](https://github.com/ilyeshdz/base/commit/52f9fba56619a00499d07d980c27bc510a3891b6))',
      '* add self-host config and Docker support ([22b5138](https://github.com/ilyeshdz/base/commit/22b5138eb2ff005c5e95529699c4ae14f5df8575))',
      '* **logs:** add configurable server event logging ([3fdfa05](https://github.com/ilyeshdz/base/commit/3fdfa05523315d27078ec141185d01ec845f68bd))',
      '* **modules:** add per-server module toggles ([c785c46](https://github.com/ilyeshdz/base/commit/c785c4688ebf2945059068d8556854cf7581cc7e))',
      '* **security:** use captcha generator for verification ([5f69132](https://github.com/ilyeshdz/base/commit/5f691327ef99b6d552b1d91e88c7a1f02773ec17))',
      '* **tickets:** add support ticket module ([85e736e](https://github.com/ilyeshdz/base/commit/85e736e9165a25e9510e5b36dec2baa8bb12b263))',
      '* welcome new servers ([b54b5f9](https://github.com/ilyeshdz/base/commit/b54b5f9a6eee91042e09ae2ce1012423cba8dcd2))',
      '* **welcome:** add arrival and departure messages ([6345929](https://github.com/ilyeshdz/base/commit/63459290ab17f5208715101e788a4d1e917d1bfb))',
    ].join('\n'),
  },
];

function renderReleases(releases: Release[]) {
  if (!target) return;
  target.replaceChildren();

  if (releases.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'py-4 text-sm text-[#9a9d97]';
    empty.textContent = 'No releases yet.';
    target.append(empty);
    return;
  }

  for (const [index, release] of releases.slice(0, 5).entries()) {
    const entry = document.createElement('details');
    entry.className = 'rounded-xl border border-[#272927] bg-[#111211] p-5';
    entry.open = index === 0;
    const summary = document.createElement('summary');
    summary.className = 'flex cursor-pointer list-none items-center justify-between gap-5';
    const titleBlock = document.createElement('div');
    const date = document.createElement('p');
    date.className = 'mb-1 text-[11px] text-[#9a9d97]';
    date.textContent = new Date(release.published_at).toLocaleDateString('en', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const heading = document.createElement('h3');
    heading.className = 'm-0 text-base font-medium';
    const title = release.name || release.tag_name;
    const semver = title.match(/v?\d+\.\d+\.\d+/)?.[0] ?? release.tag_name;
    const versionLabel = `v${semver.replace(/^v/, '')}`;
    heading.textContent = versionLabel;
    titleBlock.append(date, heading);
    const chevron = document.createElement('i');
    chevron.dataset.lucide = 'chevron-down';
    chevron.className = 'size-4 shrink-0 text-[#c5fa70]';
    chevron.setAttribute('aria-hidden', 'true');
    summary.append(titleBlock, chevron);
    entry.append(summary);

    const notes = document.createElement('div');
    notes.className = 'mt-5 border-t border-[#272927] pt-4';
    let list: HTMLUListElement | null = null;
    for (const rawLine of (release.body || '').split('\n')) {
      const line = rawLine.trim();
      if (line.startsWith('### ')) {
        list = document.createElement('ul');
        list.className = 'mb-4 grid list-none gap-2 p-0';
        const label = document.createElement('h4');
        label.className = 'mb-3 mt-0 text-sm font-medium';
        label.textContent = line
          .slice(4)
          .toLowerCase()
          .replace(/^./, (letter) => letter.toUpperCase());
        notes.append(label, list);
      } else if (/^[-*]\s+/.test(line) && list) {
        const item = document.createElement('li');
        item.className = 'relative pl-4 text-xs leading-relaxed text-[#b7bab3]';
        const marker = document.createElement('span');
        marker.className = 'absolute left-0 top-[.55em] size-[5px] rounded-full bg-[#c5fa70]';
        marker.setAttribute('aria-hidden', 'true');
        item.append(marker);
        appendReleaseText(item, line.replace(/^[-*]\s+/, ''));
        list.append(item);
      }
    }
    if (release.html_url) {
      const link = document.createElement('a');
      link.className = 'inline-flex items-center gap-1 text-xs font-medium text-[#c5fa70]';
      link.href = release.html_url;
      link.textContent = 'View on GitHub';
      const external = document.createElement('i');
      external.dataset.lucide = 'arrow-up-right';
      external.className = 'size-3';
      external.setAttribute('aria-hidden', 'true');
      link.append(external);
      notes.append(link);
    }
    entry.append(notes);
    target.append(entry);
  }
  createIcons({ icons: { ArrowLeft, ArrowUpRight, ChevronDown } });
}

function appendReleaseText(target: HTMLElement, markdown: string) {
  const tokens = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g;
  let position = 0;
  for (const match of markdown.matchAll(tokens)) {
    const start = match.index ?? 0;
    const label = match[1] ?? '';
    const url = match[2];
    if (!url) continue;
    target.append(document.createTextNode(markdown.slice(position, start).replace(/\*\*/g, '').replace(/`/g, '')));
    const link = document.createElement('a');
    link.href = url;
    link.textContent = label;
    target.append(link);
    position = start + match[0].length;
  }
  target.append(document.createTextNode(markdown.slice(position).replace(/\*\*/g, '').replace(/`/g, '')));
}

async function loadReleases() {
  try {
    if (import.meta.env.DEV && preview) {
      renderReleases(previewReleases);
      return;
    }

    const response = await fetch('/base/releases.json');
    if (!response.ok) throw new Error('Release data unavailable');
    renderReleases((await response.json()) as Release[]);
  } catch {
    if (!target) return;
    target.textContent = '';
    const fallback = document.createElement('p');
    fallback.className = 'py-4 text-sm text-[#9a9d97]';
    fallback.textContent = 'Releases are on GitHub.';
    target.append(fallback);
  }
}

void loadReleases();
createIcons({ icons: { ArrowLeft, ArrowUpRight, ChevronDown } });
