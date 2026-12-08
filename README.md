# iSchool Executive Projects Dashboard — GitHub Pages build

This folder is the finished website: plain HTML, CSS, JavaScript and JSON data. It needs no build step, server or database.

## ⚠️ Privacy: the site will be public

On GitHub Free, Pro and Team, a GitHub Pages site is **public on the internet, even if the repository is private**. The data files in `data/` contain **children's names and Student IDs**, and anyone who finds the link can open or download them.

GitHub Pages has no password option on those plans. Only organisations on GitHub Enterprise Cloud can publish a Pages site privately, so that only people with access to the repository can see it.

Search engines are asked not to index the site (`robots.txt` and a `noindex` tag), but that does not stop anyone who has the link.

## Publish

1. Open your repository on github.com.
2. **Add file → Upload files**, then drag in **everything in this folder**: `index.html`, `.nojekyll`, `robots.txt`, and the `assets`, `css`, `data` and `js` folders. Upload the files and folders themselves, not the zip.
   - `.nojekyll` is a hidden file. If your computer hides it, enable "show hidden files", or create it on GitHub with **Add file → Create new file**, name it `.nojekyll` and leave it empty.
3. Click **Commit changes**.
4. Go to **Settings → Pages**. Under **Build and deployment**, set **Source** to *Deploy from a branch*, **Branch** to `main` and the folder to `/ (root)`, then click **Save**.
5. After a minute or two, the page shows your link: `https://<your-account>.github.io/<repository-name>/`.

## Update the data later

Replace the files in `data/`, for example with new exports processed by the scripts in the full project, and commit. GitHub Pages republishes automatically.
