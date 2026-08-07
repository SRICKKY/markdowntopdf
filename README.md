# markdowntopdf

A clean, free online Markdown editor with live preview and one-click PDF export.

**Live app:** [https://markdowntopdf-two.vercel.app/](https://markdowntopdf-two.vercel.app/)

---

## Features

- **Split workspace** — write Markdown on the left, preview on the right
- **Live preview** — GitHub Flavored Markdown (tables, task lists, strikethrough)
- **PDF download** — export the rendered preview as a multi-page A4 PDF
- **Local drafts** — editor content is saved in `localStorage`
- **No signup** — open the app and start writing

---

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

| Script        | Description              |
| ------------- | ------------------------ |
| `npm run dev`   | Start the development server |
| `npm run build` | Create a production build    |
| `npm run start` | Run the production server    |
| `npm run lint`  | Run ESLint                   |

---

## Stack

- [Next.js](https://nextjs.org/) (App Router)
- [React](https://react.dev/) + TypeScript
- [Tailwind CSS](https://tailwindcss.com/)
- [react-markdown](https://github.com/remarkjs/react-markdown) + remark-gfm
- [html2canvas](https://html2canvas.hertzen.com/) + [jsPDF](https://github.com/parallax/jsPDF)

---


---

## Deploy

This project is deployed on [Vercel](https://vercel.com).

Push to your connected GitHub branch to redeploy, or import the repo in the Vercel dashboard.

---

## License

Private project — all rights reserved.
