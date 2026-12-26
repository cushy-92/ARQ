set -e
node_modules/.bin/esbuild main.js --format=esm --external:./reader.js* --bundle --minify --legal-comments=external --outfile=studio.js
node_modules/.bin/esbuild scan.js --bundle --minify --format=esm --outfile=reader.js
node_modules/.bin/esbuild portal.js --external:./reader.js* --external:./studio.js* --bundle --format=esm --minify --outfile=start.js
node_modules/.bin/esbuild objects/element.js --format=esm --bundle --minify --legal-comments=external --outfile=viewer.js
