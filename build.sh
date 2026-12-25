set -e
node_modules/.bin/esbuild main.js --external:./reader.js* --bundle --minify --legal-comments=external --outfile=studio.js
node_modules/.bin/esbuild scan.js --bundle --minify --format=esm --outfile=reader.js
