import { email } from './portfolio'

export default function SiteFooter({ children }) {
  return (
    <footer className="site-footer">
      <div className="page-width footer-inner">
        <p>© {new Date().getFullYear()} Yigit Bayraktaroglu</p>
        {children}
        <p>Vienna, Austria <span aria-hidden="true">·</span> <a href={`mailto:${email}`}>{email}</a></p>
      </div>
    </footer>
  )
}
