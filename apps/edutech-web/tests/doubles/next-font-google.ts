// Test double for next/font/google. The real loader fetches font files, which a unit test must not do.
// It keeps the one property the layout reads: the CSS variable name the font is exposed under.

interface FontOptions {
  readonly variable: string;
  readonly subsets: readonly string[];
}

interface FontDouble {
  readonly className: string;
  readonly variable: string;
}

function fontDouble(options: FontOptions): FontDouble {
  return { className: "font-double", variable: options.variable };
}

export const Geist = fontDouble;
export const Geist_Mono = fontDouble;
