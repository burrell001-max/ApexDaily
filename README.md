# ApexDaily logo pack

Copy into your Next.js project, keeping the folder structure:

public/
  favicon.ico              16/32/48 (helmet crop for legibility)
  icon.png                 512x512
  apple-touch-icon.png     180x180
  opengraph-image.png      1200x630 social share image
  brand/logo-1024.png      transparent master (circle only)
  brand/logo-512|256|128|64.webp
  brand/favicon-source.png
src/components/Logo.tsx    reusable <Logo size showText priority href />
src/theme.css              gold/dark palette tokens -> paste into globals.css
src/metadata-snippet.tsx   metadata, icons, OG and Organization JSON-LD

Delete any old app/favicon.ico or app/icon.* so they do not override these.
