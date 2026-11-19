import { useEffect, useState } from "react";
import { useLocation, Link } from "react-router-dom"; // Add Link import
import HeroSocialMedia from "../homeComponent/HeroSocialMedia";
import { IoChevronDownSharp } from "react-icons/io5";

function FloatingMenu() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // Only true after the user actually clicks the down-arrow button — starts at 0°.
  const [isCloseArrowRotated, setIsCloseArrowRotated] = useState(false);
  const location = useLocation();

  // Close the panel on any route change — e.g. clicking "Login" in the navbar,
  // which navigates without touching this component's handlers.
  //
  // Unless the navigation asked for it open. The New Project wizard hides this
  // component's button (see hideFloatingButton), so its Back button is the only
  // way out, and it returns to the home page with the menu showing — which is
  // the state the visitor left, rather than a home page they then have to
  // reopen the menu on.
  useEffect(() => {
    const wantsOpen = Boolean(
      (location.state as { openMenu?: boolean } | null)?.openMenu,
    );
    if (wantsOpen) setIsCloseArrowRotated(false);
    setIsMenuOpen(wantsOpen);
  }, [location.pathname, location.state]);

  const openMenu = () => {
    setIsCloseArrowRotated(false);
    setIsMenuOpen(true);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  // Rotate the arrow, then close the panel.
  const handleCloseArrowClick = () => {
    setIsCloseArrowRotated(true);
    setIsMenuOpen(false);
  };

  // Close menu when navigating
  const handleNavigation = () => {
    setIsMenuOpen(false);
  };

  const hideFloatingButton = [
    "/new-project",
    "/login",
    "/register",
    "/profile-settings",
    "/about",
    "/signup",
    "/forgotPassword",
    "/resetPassword",
    "/user-dashboard",
  ].includes(location.pathname);

  return (
    <>
      {!isMenuOpen && !hideFloatingButton && (
        // The surface is a layer of its own, not the button's own background:
        // `opacity` applies to an element and everything inside it, so fading
        // the button faded the label with it. Only this layer fades.
        <button
          onClick={openMenu}
          className="group fixed bottom-[calc(2rem+env(safe-area-inset-bottom))] left-1/2 transform -translate-x-1/2 z-20 text-sm font-semibold w-20 h-24 cursor-pointer text-black flex items-center justify-center"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full dot-grid-surface border border-gray-300 shadow-lg opacity-50 transition-all duration-300 group-hover:opacity-100 group-hover:shadow-xl"
          />
          <span className="relative">Menu</span>
        </button>
      )}
      <div
        className={`fixed top-16 left-0 right-0 h-[calc(100lvh-4rem)] dot-grid-surface z-99 text-black shadow-2xl transform transition-transform duration-300 ease-in-out py-[10px] lg:py-[15px] lg:pb-0 ${
          isMenuOpen ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="flex flex-col justify-between h-full overflow-y-auto pb-[calc(env(safe-area-inset-bottom)_+_(100lvh_-_100dvh)_+_1.5rem)] lg:pb-[calc(env(safe-area-inset-bottom)_+_(100lvh_-_100dvh))]">
          <div className="px-6 py-2">
            {/* Close Button */}
            <div className="flex justify-center items-center">
              <button
                onClick={handleCloseArrowClick}
                className="text-gray-500 cursor-pointer hover:text-white mr-[4px] hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors"
              >
                <IoChevronDownSharp
                  className={`w-10 h-10 transition-transform duration-300 hover:rotate-180 ${
                    isCloseArrowRotated ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>

            {/* Services Section */}
            <div className="mb-3">
              <h3 className="text-base font-semibold mb-2 text-gray-700">
                Architecture
              </h3>
              <div className="space-y-2">
                <Link
                  to="/new-project"
                  onClick={handleNavigation}
                  className="block py-1 px-4 rounded-lg text-sm hover:bg-gray-100 hover:text-black font-extralight"
                >
                  Start a Project
                </Link>
                <Link
                  to="/portfolio"
                  onClick={handleNavigation}
                  className="block py-1 px-4 rounded-lg text-sm hover:bg-gray-100 hover:text-black font-extralight"
                >
                  Our Projects
                </Link>
              </div>
            </div>

            {/* Media Section */}
            <div className="mb-3">
              <h3 className="text-base font-semibold mb-2 text-gray-700">
                Explore
              </h3>
              <div className="space-y-2">
                <Link
                  to="/from-the-studio"
                  onClick={handleNavigation}
                  className="block py-1 px-4 rounded-lg text-sm hover:bg-gray-100 hover:text-black font-extralight"
                >
                  From the Studio
                </Link>
                <Link
                  to="/shop"
                  onClick={handleNavigation}
                  className="block py-1 px-4 rounded-lg text-sm hover:bg-gray-100 hover:text-black font-extralight"
                >
                  Shop
                </Link>
              </div>
            </div>

            {/* About Section */}
            <div className="space-y-2">
              <h3 className="text-base font-semibold mb-2 text-gray-700">
                About
              </h3>
              <Link
                to="/about"
                onClick={handleNavigation}
                className="block py-1 px-4 rounded-lg text-sm hover:bg-gray-100 hover:text-black font-extralight"
              >
                Our Story
              </Link>
              <Link
                to="/contact"
                onClick={handleNavigation}
                className="block py-1 px-4 rounded-lg text-sm hover:bg-gray-100 hover:text-black font-extralight"
              >
                Contact
              </Link>
            </div>

            {/* Login Section */}
            {/* <div className="mb-6 hidden md:block">
              <h3 className="text-base font-semibold mb-2 text-gray-700">
                Account
              </h3>
              <Link
                to="/login"
                onClick={handleNavigation}
                className="block py-1 px-4 rounded-lg text-sm hover:bg-gray-100 hover:text-black font-extralight"
              >
                Log In
              </Link>
            </div> */}
          </div>

          {/* Social Media Section. Its own bottom margin is left alone:
              `justify-between` aligns the last item by its *margin* box, so
              cancelling that margin with a negative one pushed the element's
              border box past the container and produced a scrollbar. The footer
              is lowered by trimming the padding beneath it instead — see the
              `lg:` rules on the panel and on this scroll container.

              Wrapped so the rule it renders and the footer below it count as
              one flex item. The component returns a fragment, so its `<hr>` and
              its footer block were landing as two separate children and
              `justify-between` pushed the rule out into the middle of the empty
              space instead of leaving it sitting above the footer. The wrapper
              is unstyled, so nothing else about the footer moves. */}
          <div>
            <HeroSocialMedia onNavigation={handleNavigation} />
          </div>
        </div>
      </div>
      {/* Backdrop overlay */}
      {isMenuOpen && (
        <div className="fixed inset-0 bg-black/50 z-5" onClick={closeMenu} />
      )}
    </>
  );
}

export default FloatingMenu;
