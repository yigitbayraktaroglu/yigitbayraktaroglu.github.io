import Logo from './Logo'
import { email } from './portfolio'

export default function SiteFooter({ children }) {
  return (
    <footer className="site-footer">
      <div className="page-width footer-inner">
        <div className="footer-owner">
          <Logo />
          <p>© {new Date().getFullYear()} Yigit Bayraktaroglu</p>
        </div>
        {children}
        <p>Vienna, Austria <span aria-hidden="true">·</span> <a href={`mailto:${email}`}>{email}</a></p>
      </div>
    </footer>
  )
}
