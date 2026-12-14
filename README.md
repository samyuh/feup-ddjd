# Obsidia

**[Play Obsidia in your browser](https://obsidia.samuh.dev/)** · [Controls and campaign guide](obsidia-web/README.md)

Use a desktop browser with WebGL 2, a keyboard, and a mouse.

Galena remembers two knocks on the kitchen door. Eleven years after the sky broke, Agathe hears them again. Follow the sound across the floating islands and uncover what happened to Galena’s family.

## Original Unity project

The [original team](obsdia-unity/README.md) created Obsidia **without any AI** as their final project for [Design and Development of Digital Games (DDJD)](https://sigarra.up.pt/feup/en/UCURR_GERAL.FICHA_UC_VIEW?pv_ocorrencia_id=560275), a curricular unit at the Faculty of Engineering of the University of Porto (FEUP).

The [`obsdia-unity`](obsdia-unity/) folder preserves the original Unity and FMOD projects.

## Web edition

OpenAI Codex, an AI coding agent, later adapted and enhanced Obsidia for the browser. The [web edition](obsidia-web/) in this branch keeps the original six islands and adds a seventh, **The Bell Above the Clouds**. Examine recovered artifacts to find handwritten clues and unlock three optional boss fights.

![Galena and Agathe looking out over the floating islands in the web edition's title artwork](obsidia-web/public/dawn.jpg)

### Play locally

From the repository root, run these commands with Node.js 22.12 or later.

```sh
cd obsidia-web
npm ci
npm start
```

Open [localhost:5173](http://localhost:5173/) while the server is running.
