import { Link } from 'react-router-dom';

export function AppFooter() {
  return (
    <footer className="bg-agri-text text-agri-bg mt-12 border-t border-agri-border">
      <div className="max-w-[1280px] mx-auto px-4 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <h2 className="text-lg font-bold text-white">AgriMart</h2>
          <p className="text-sm text-agri-bg/85 mt-2">
            Trusted marketplace for farm supplies, agricultural equipment rental, and direct farmer produce.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-agri-amber">Explore</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link to="/products" className="hover:underline inline-block py-1">
                Agricultural Products
              </Link>
            </li>
            <li>
              <Link to="/equipment" className="hover:underline inline-block py-1">
                Equipment Rental
              </Link>
            </li>
            <li>
              <Link to="/farm-products" className="hover:underline inline-block py-1">
                Direct Farm Products
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-agri-amber">Support & Legal</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link to="/about" className="hover:underline inline-block py-1">
                About AgriMart
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:underline inline-block py-1">
                Contact Us
              </Link>
            </li>
            <li>
              <Link to="/help" className="hover:underline inline-block py-1">
                Help & Complaints
              </Link>
            </li>
            <li>
              <Link to="/privacy" className="hover:underline inline-block py-1">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:underline inline-block py-1">
                Terms and Conditions
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
