import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer-grid">
          <div>
            <div className="site-footer-brand">ShopWave</div>
            <p className="site-footer-copy">
              Curated objects across personal electronics, apparel, homeware,
              grooming, literature, and daily essentials.
            </p>
          </div>

          <div>
            <div className="site-footer-heading">Catalogue</div>
            <ul className="site-footer-links">
              <li><Link to="/products">All Objects</Link></li>
              <li><Link to="/category/electronics">Electronics</Link></li>
              <li><Link to="/category/fashion">Apparel</Link></li>
              <li><Link to="/category/home-kitchen">Home &amp; Kitchen</Link></li>
            </ul>
          </div>

          <div>
            <div className="site-footer-heading">Account</div>
            <ul className="site-footer-links">
              <li><Link to="/orders">Order History</Link></li>
              <li><Link to="/cart">Shopping Bag</Link></li>
              <li><Link to="/login">Sign In</Link></li>
              <li><Link to="/register">Register</Link></li>
            </ul>
          </div>

          <div>
            <div className="site-footer-heading">Standards</div>
            <ul className="site-footer-links">
              <li><span>Free Dispatch ≥ ₹999</span></li>
              <li><span>30-Day Returns</span></li>
              <li><span>Razorpay &amp; COD</span></li>
            </ul>
          </div>
        </div>

        <div className="site-footer-bottom">
          <span>© {new Date().getFullYear()} ShopWave. All prices in INR (₹).</span>
          <span>Pan-India Dispatch</span>
        </div>
      </div>
    </footer>
  )
}
