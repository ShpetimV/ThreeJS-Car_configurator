# Three.js Car Configurator React App

### Shpetim Veseli - IT23a - VC1 Course

## Overview

This application is an interactive car configurator built with React and Three.js. It is made for the VC1 Course and allows users to customize a 3D car model.

## Features

- **3D Car Model**: High-quality, interactive 3D car model rendered using Three.js.
- **Color Customization**: Change the body and Wheel colors of the car.
- **Interactive Configurator**: Select different trims, wheels, and accessories for a personalized experience.
- **Pricing Information**: View updated pricing based on selected options.
- **Finance Calculator**: Estimate monthly payments based on your chosen configuration and financing terms.

## Tech Stack

- **React**: Frontend framework for building the user interface.
- **Three.js**: 3D rendering library to display the car model.
- **GLTFLoader**: To load GLTF/GLB 3D model files.
- **OrbitControls**: For intuitive 3D model navigation and interaction.

## Installation and Usage

1. **Clone the repository:**
   ```bash
   git clone https://github.com/yourusername/threejs-car-configurator.git
   cd threejs-car-configurator
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm start
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser to view the app.

## Build and Deployment

To create a production-ready build, run:

```bash
npm run build
```

This will generate optimized static files in the `build` directory, which can be deployed to any static hosting service.

## Folder Structure

```
threejs-car-configurator/
├── public/                 # Static files and index.html
├── src/
│   ├── components/         # React components (Configurator, FinanceCalculator, etc.)
│   ├── assets/             # 3D models, textures, and images
│   ├── hooks/              # Custom React hooks
│   ├── utils/              # Utility functions
│   ├── App.js              # Main app component
│   ├── index.js            # Entry point
│   └── styles/             # CSS/SCSS styles
├── .gitignore
├── package.json
└── README.md
```


