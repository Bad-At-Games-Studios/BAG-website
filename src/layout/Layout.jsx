import { useLocation, Outlet, ScrollRestoration } from "react-router-dom";

import Header from "../components/Header/Header";
import Footer from "../components/Footer/Footer";
import ThemeManager from "../components/ThemeManager/ThemeManager";
import LoadingSection from "../components/LoadingSection/LoadingSection";

const Layout = () => {
  const { pathname } = useLocation();
  if (
    pathname === "/admin/merch" ||
    pathname === "/shop" ||
    /^\/merch(?:\/|$)/.test(pathname)
  )
    return (
      <>
        <ScrollRestoration />
        {pathname === "/admin/merch" ? <main><Outlet /></main> : <Outlet />}
      </>
    );
  return (
    <>
      <LoadingSection />
      <ScrollRestoration />
      <ThemeManager />
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
    </>
  );
};

export default Layout;
