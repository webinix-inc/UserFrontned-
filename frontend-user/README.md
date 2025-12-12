# Shilpani User-Facing Frontend

Modern React application with Redux state management, routing, and pagination.

## 🚀 Features

- ✅ React Router for navigation (no HTML pages)
- ✅ Redux Toolkit for state management
- ✅ Pagination for products
- ✅ Homepage with banner from database
- ✅ Modern UI with Tailwind CSS
- ✅ Responsive design
- ✅ Product catalog with filtering
- ✅ Category pages
- ✅ Product detail pages
- ✅ Search functionality

## 📦 Installation

```bash
cd src/frontend-user
npm install
```

## 🏃 Running

### Option 1: Run from Root (All Services)
```bash
# From project root
npm start
```
Runs Backend + Admin + User frontend together

### Option 2: Run User Frontend Only
```bash
cd src/frontend-user
npm install  # If not installed
npm start
```

The app will run on `http://localhost:3000`

## 🏗️ Structure

```
src/frontend-user/
├── src/
│   ├── components/
│   │   ├── layout/        # Navbar, Footer
│   │   ├── products/      # ProductCard
│   │   └── common/        # Pagination
│   ├── pages/             # All page components
│   │   ├── HomePage.js
│   │   ├── ProductsPage.js
│   │   ├── ProductDetailPage.js
│   │   ├── CategoryPage.js
│   │   ├── AboutPage.js
│   │   └── ContactPage.js
│   ├── store/
│   │   ├── store.js       # Redux store
│   │   └── slices/        # Redux slices
│   │       ├── productsSlice.js
│   │       ├── categoriesSlice.js
│   │       ├── bannerSlice.js
│   │       └── uiSlice.js
│   ├── App.js
│   └── index.js
└── package.json
```

## 🎨 Banner Management

Admins can upload homepage banners from the admin panel:
1. Go to Admin Panel → Banner Manager
2. Click "+ Add Banner"
3. Upload image, set title, description
4. Set type to "Home Banner"
5. Save

The homepage will automatically display the active home banner.

## 🔌 API Integration

All data comes from the backend API:
- Products: `/api/public/products`
- Categories: `/api/public/categories`
- Banners: `/api/public/banners?type=home`
- Single Product: `/api/public/products/:id`

## 📄 Pages

- `/` - Homepage (with banner)
- `/products` - Products listing with pagination
- `/products/:id` - Product detail
- `/category/:id` - Category page
- `/about` - About page
- `/contact` - Contact page

## 🔧 Environment Variables

Create `.env` file in `src/frontend-user/` (optional):
```env
REACT_APP_API_URL=http://localhost:5000
REACT_APP_SITE_URL=https://shilpani.com
```

**Note:** If `.env` doesn't exist, defaults are used:
- API URL: `http://localhost:5000`
- Site URL: `https://shilpani.com`

## 📱 Responsive

Fully responsive design that works on:
- Mobile phones
- Tablets
- Desktops

