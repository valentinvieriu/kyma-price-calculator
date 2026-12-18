import { type ReactNode, useId } from 'react';

function Scene({ children }: { children: ReactNode }) {
  const dots = useId();
  return (
    <svg
      className="home-art"
      viewBox="0 0 400 190"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern id={dots} width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.5" fill="currentColor" />
        </pattern>
      </defs>
      <path
        d="M37 106C52 46 122 22 179 36S268 7 326 39 376 128 337 150 232 149 181 166 16 180 37 106Z"
        fill="currentColor"
        opacity=".07"
      />
      <path
        d="M12 80h66v63H12zm300-54h68v48h-68z"
        fill={`url(#${dots})`}
        opacity=".24"
      />
      <path
        d="M53 33q1 10 11 11-10 1-11 11-1-10-11-11 10-1 11-11M350 129q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9"
        fill="currentColor"
      />
      <g strokeLinejoin="round" strokeLinecap="round">
        {children}
      </g>
    </svg>
  );
}

function NodeStack() {
  return (
    <g>
      <path d="m0 14 40 20 40-20-40-20z" fill="currentColor" opacity=".16" />
      {[0, -17].map((y) => (
        <g key={y} transform={`translate(0 ${y})`}>
          <path
            d="M0 0v12q0 3 3 4l33 16q4 2 8 0l33-16q3-1 3-4V0Z"
            fill="var(--kpc-app-7)"
          />
          <path d="M0 0v12q0 3 3 4l33 16q2 1 4 1V0Z" fill="var(--kpc-app-8)" />
          <path
            d="M3-3 36-19q4-2 8 0L77-3q6 3 0 6L44 19q-4 2-8 0L3 3q-6-3 0-6Z"
            fill="var(--ds-selected)"
            stroke="var(--kpc-app-2)"
            strokeWidth="1.5"
          />
          <path
            d="m8 12 13 6m39-1 2-1m6-3 2-1"
            stroke="var(--ds-text-contrast)"
            strokeWidth="3"
          />
        </g>
      ))}
      <path d="m23-17 17-8 17 8-17 8Z" fill="var(--kpc-app-4)" />
    </g>
  );
}

export function ApplicationIllustration() {
  return (
    <Scene>
      <g transform="translate(48 59)">
        <rect
          x="28"
          y="-25"
          width="116"
          height="84"
          rx="10"
          fill="var(--kpc-app-4)"
        />
        <rect
          x="14"
          y="-12"
          width="116"
          height="84"
          rx="10"
          fill="var(--kpc-app-6)"
        />
        <rect
          width="116"
          height="84"
          rx="10"
          fill="var(--ds-surface)"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M1 21V10a9 9 0 0 1 9-9h96a9 9 0 0 1 9 9v11Z"
          fill="currentColor"
        />
        <path
          d="M12 11h.2m9 0h.2m9 0h.2"
          stroke="var(--ds-text-contrast)"
          strokeWidth="5"
        />
        <g fill="none" stroke="currentColor" strokeWidth="5">
          <path
            className="home-code"
            d="m40 40-13 12 13 12m36-24 13 12-13 12m-12-29L52 69"
          />
          <path
            className="home-cloud"
            d="M42 67a12 12 0 0 1-1-24 17 17 0 0 1 32 2 11 11 0 0 1 1 22Z"
          />
          <path className="home-new" d="M42 52h32M58 36v32" />
        </g>
      </g>
      <path
        d="M196 103h21m-8-8 8 8-8 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      />
      <g transform="translate(269 64)">
        <NodeStack />
      </g>
      <g transform="translate(224 101)">
        <NodeStack />
      </g>
      <g transform="translate(277 134)">
        <NodeStack />
      </g>
    </Scene>
  );
}

export function ClusterIllustration() {
  return (
    <Scene>
      <path
        d="M83 94V56h92v91H90V94m84 32h74"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="4 6"
      />
      <g transform="translate(46 101)">
        <NodeStack />
      </g>
      <g transform="translate(129 62)">
        <NodeStack />
      </g>
      <g transform="translate(129 134)">
        <NodeStack />
      </g>
      <g transform="translate(228 47)">
        <rect
          x="7"
          y="7"
          width="112"
          height="98"
          rx="12"
          fill="currentColor"
          opacity=".28"
        />
        <rect
          width="112"
          height="98"
          rx="12"
          fill="var(--ds-surface)"
          stroke="currentColor"
          strokeWidth="2"
        />
        {[24, 49, 74].map((y) => (
          <g key={y} className="home-slider" transform={`translate(0 ${y})`}>
            <path
              d="M18 0h76"
              stroke="currentColor"
              strokeWidth="5"
              opacity=".18"
            />
            <rect x="16" y="-2.5" rx="2.5" height="5" fill="currentColor" />
            <circle
              r="8"
              fill="var(--ds-surface)"
              stroke="currentColor"
              strokeWidth="3"
            />
          </g>
        ))}
      </g>
    </Scene>
  );
}
