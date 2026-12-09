'use client';

import { useEffect, useState } from 'react';
import { CopyButton } from '@/components/console/ui';

export type Asset = { name: string; url: string; size: number };
type Os = 'mac' | 'linux' | 'windows';

const INSTALL = 'curl -fsSL https://github.com/ScienceWerx-Inc/brico_release/releases/latest/download/install.sh | sh';

const BINARIES: { os: Os; label: string; file: string }[] = [
  { os: 'mac', label: 'macOS, Apple silicon', file: 'brico-darwin-arm64' },
  { os: 'mac', label: 'macOS, Intel', file: 'brico-darwin-amd64' },
  { os: 'linux', label: 'Linux, x64', file: 'brico-linux-amd64' },
  { os: 'linux', label: 'Linux, ARM64', file: 'brico-linux-arm64' },
  { os: 'windows', label: 'Windows, x64', file: 'brico-windows-amd64.exe' },
  { os: 'windows', label: 'Windows, ARM64', file: 'brico-windows-arm64.exe' },
];

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

/** The CLI section: the install line for this visitor's OS first, then every binary. */
export default function CliPicker({ assets }: { assets: Asset[] }) {
  const [os, setOs] = useState<Os>('mac');
  useEffect(() => {
    const p = `${navigator.platform} ${navigator.userAgent}`.toLowerCase();
    setOs(p.includes('win') ? 'windows' : p.includes('linux') || p.includes('android') ? 'linux' : 'mac');
  }, []);
  const byName = new Map(assets.map((a) => [a.name, a]));
  const sums = byName.get('SHA256SUMS.txt');

  return (
    <div>
      <div className="dl-os" role="tablist" aria-label="Operating system">
        {(['mac', 'linux', 'windows'] as const).map((o) => (
          <button key={o} type="button" role="tab" aria-selected={os === o} onClick={() => setOs(o)}>
            {o === 'mac' ? 'macOS' : o === 'linux' ? 'Linux' : 'Windows'}
          </button>
        ))}
      </div>

      {os === 'windows' ? (
        <div className="dl-steps">
          <p>Download the binary below, rename it to <code>brico.exe</code>, and put it in a folder on your <code>PATH</code>. Then in PowerShell:</p>
          <div className="cx-code"><CopyButton text="brico guard" />brico guard</div>
        </div>
      ) : (
        <div className="dl-steps">
          <p>One line. It picks the right binary, checks it against the release checksums, and installs it to <code>~/.local/bin</code>:</p>
          <div className="cx-code"><CopyButton text={INSTALL} />{INSTALL}</div>
        </div>
      )}

      <ul className="dl-files">
        {BINARIES.filter((b) => b.os === os).map((b) => {
          const a = byName.get(b.file);
          return (
            <li key={b.file}>
              <span>{b.label}</span>
              {a ? (
                <a className="cx-btn-ghost cx-btn-sm" href={a.url}>
                  Download <span className="cx-muted">{mb(a.size)}</span>
                </a>
              ) : (
                <span className="cx-muted">not in this release</span>
              )}
            </li>
          );
        })}
      </ul>
      {sums && (
        <p className="cx-hint">
          Verify a download against <a href={sums.url}>SHA256SUMS.txt</a>.
        </p>
      )}
    </div>
  );
}
