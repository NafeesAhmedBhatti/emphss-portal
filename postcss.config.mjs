import path from "node:path";

const legacyCompatPluginPath = path.join(
  process.cwd(),
  "postcss-legacy-browser-compat.cjs"
);

const config = {
  plugins: {
    "@tailwindcss/postcss": {},
    "@csstools/postcss-cascade-layers": {},
    "postcss-preset-env": {
      stage: 2,
      browsers: [
        "chrome >= 75",
        "android >= 75",
        "safari >= 13",
        "ios_saf >= 13",
        "firefox >= 78",
        "edge >= 79",
      ],
      features: {
        "cascade-layers": false,
        "media-query-ranges": true,
        "nesting-rules": true,
        "color-mix": true,
        "oklab-function": true,
        "color-functional-notation": true,
        "logical-properties-and-values": true,
        "is-pseudo-class": false,
      },
    },
    [legacyCompatPluginPath]: { v: 2 },
  },
};

export default config;
