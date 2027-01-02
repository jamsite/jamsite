# jamsite-dev

Jamsite-dev - Development version of Jamsite framework.

## Usage

Jamsite needs Node.js 20.19+ or 22.12+.

Install `jamsite-cli` globally with `npm i -g @jamsite/jamsite-cli`, then create a site from a starter and start it in development mode:

```bash
% jamsite new my-site
% cd my-site
% npm install
% jamsite start-dev
```

Starters list `@jamsite/jamsite-dev` in `devDependencies`. For an existing site, add it with `npm i -D @jamsite/jamsite-dev`.

Open Browsersync url from output in a browser (http://localhost:3000):

```
[Browsersync] Proxying: http://localhost:3030
[Browsersync] Access URLs:
 --------------------------------------
       Local: http://localhost:3000
    External: http://192.168.1.239:3000
 --------------------------------------
          UI: http://localhost:3001
 UI External: http://localhost:3001
 --------------------------------------
 ```

## Chrome DevTools workspace

Chrome 136+ can save the changes you make in DevTools to the files of your site. Open the site on `localhost`, then in DevTools go to Sources > Workspaces, press Connect next to the site folder and allow Chrome to access it. Files that a bundler or a template generates can't be mapped back to their source this way.

Jamsite-dev tells Chrome where the folder is at `/.well-known/appspecific/com.chrome.devtools.json`. It only answers requests from your own computer, and `jamsite start` doesn't have this at all. To send something else, for example the path on the host when the site runs in a container, put your own file at that path in `src/public/`.

## TODO

- :heavy_check_mark: pluggable asset bundler (webpack, rollup)
- restart server on api changes
- dev mode custom error page with mini tutorial
- dev api, e.g. create new page interface from default 404 page
