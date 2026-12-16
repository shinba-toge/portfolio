/** Original layered vector artwork, decorative and fully CSS-driven. */
export function HeroBackground() {
  return (
    <>
      <div className="hero-depth" aria-hidden="true">
        <svg
          className="depth-poster"
          viewBox="0 0 1040 740"
          preserveAspectRatio="xMinYMid slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="depth-light" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#f3f7fc" />
              <stop offset="1" stopColor="#e4eef9" />
            </linearGradient>
            <linearGradient id="depth-edge" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#e5eef9" />
              <stop offset="1" stopColor="#cadaef" />
            </linearGradient>
          </defs>
          <g className="depth-far">
            <path d="M-290 500L330 -120H576L-44 500Z" fill="#f2f6fc" />
            <path d="M-190 755L500 65L748 65L58 755Z" fill="#f4f7fc" />
            <path
              d="M-240 655L422 -7L478 -7L-184 655Z"
              fill="#eaf1fa"
              opacity=".72"
            />
          </g>
          <g className="depth-mid">
            <path
              d="M-220 551L297 34L457 76L-60 593Z"
              fill="url(#depth-light)"
              opacity=".90"
            />
            <path
              d="M-60 593L457 76L457 98L-60 615Z"
              fill="url(#depth-edge)"
              opacity=".88"
            />
            <path
              d="M-28 698L444 226L560 258L88 730Z"
              fill="#e1ebf8"
              opacity=".58"
            />
            <path
              d="M88 730L560 258L560 280L88 752Z"
              fill="#d0dff2"
              opacity=".68"
            />
            <path
              d="M-84 528L308 136L409 136L557 -12"
              fill="none"
              stroke="#cbdcf2"
              strokeWidth="1.5"
              opacity=".8"
            />
          </g>
          <g className="depth-near">
            <path
              d="M-120 620L380 120L400 120L-100 620Z"
              fill="white"
              opacity=".8"
            />
            <path
              d="M-90 400L293 17"
              stroke="#c5d7ef"
              strokeWidth="1.35"
              opacity=".60"
              fill="none"
            />
            <path
              d="M0 602H142L365 379H547"
              stroke="#c1d3ec"
              strokeWidth="1.3"
              fill="none"
              opacity=".55"
            />
            <circle cx="142" cy="602" r="3.5" fill="#b6cbed" opacity=".7" />
            <circle cx="365" cy="379" r="2.5" fill="#b6cbed" opacity=".65" />
          </g>
          <g className="depth-light-pass">
            <path
              d="M-300 805L601 -96H688L-213 805Z"
              fill="#fff"
              opacity=".7"
            />
          </g>
        </svg>
      </div>
      <div className="hero-cut" aria-hidden="true">
        <div className="motion-field">
          <svg
            className="motion-poster"
            viewBox="0 0 600 720"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <defs>
              <pattern
                id="motion-grid"
                width="36"
                height="36"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M0 36V0H36"
                  fill="none"
                  stroke="#245cb0"
                  strokeWidth=".7"
                  opacity=".18"
                />
              </pattern>
              <linearGradient id="motion-fade" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity=".15" />
                <stop offset=".6" stopColor="#fff" stopOpacity=".7" />
                <stop offset="1" stopColor="#fff" stopOpacity=".05" />
              </linearGradient>
            </defs>
            <g className="motion-grid">
              <rect
                x="-150"
                y="-100"
                width="1000"
                height="1000"
                fill="url(#motion-grid)"
              />
            </g>
            <g className="motion-planes-back">
              <path
                d="M-120 542L452 -30H600L28 542Z"
                fill="#cfdef3"
                opacity=".84"
              />
              <path
                d="M70 785L700 156V320L235 785Z"
                fill="#b6cdec"
                opacity=".68"
              />
              <path
                d="M329 721L600 450V590L469 721Z"
                fill="#8eaddd"
                opacity=".42"
              />
            </g>
            <g className="motion-planes-front">
              <path
                d="M-58 700L560 82H628L10 700Z"
                fill="#245cb0"
                opacity=".16"
              />
              <path
                d="M104 722L600 226V296L174 722Z"
                fill="#245cb0"
                opacity=".22"
              />
              <path
                d="M378 171L600 -51V-18L411 171Z"
                fill="#245cb0"
                opacity=".46"
              />
              <path
                d="M-20 522L642 -140"
                fill="none"
                stroke="#245cb0"
                strokeWidth="2"
                opacity=".36"
              />
              <path
                d="M95 765L747 113"
                fill="none"
                stroke="#fff"
                strokeWidth="9"
                opacity=".82"
              />
            </g>
            <g className="motion-traces" fill="none">
              <path
                d="M-70 615L221 324H506L665 165"
                stroke="#245cb0"
                strokeWidth="1.4"
                opacity=".32"
              />
              <path
                d="M-70 650L221 359H506L665 200"
                stroke="#245cb0"
                strokeWidth="1.1"
                opacity=".22"
              />
              <path
                d="M-25 306H168L488 -14"
                stroke="#fff"
                strokeWidth="4"
                opacity=".86"
              />
              <circle
                cx="221"
                cy="324"
                r="4"
                fill="#245cb0"
                opacity=".55"
                stroke="none"
              />
              <circle
                cx="506"
                cy="324"
                r="3"
                fill="#245cb0"
                opacity=".55"
                stroke="none"
              />
            </g>
            <g className="motion-sheen">
              <path
                d="M-170 782L605 7H722L-53 782Z"
                fill="url(#motion-fade)"
                opacity=".62"
              />
            </g>
            <g className="motion-ticks" fill="#245cb0" opacity=".40">
              <path d="M496 74h20v2h-20zm9-9h2v20h-2zM103 615h14v2h-14zm6-6h2v14h-2z" />
              <circle cx="512" cy="601" r="3" />
              <circle cx="483" cy="600" r="1.5" />
              <circle cx="470" cy="600" r="1.5" />
            </g>
          </svg>
        </div>
      </div>
    </>
  );
}
