import { Link } from 'react-router'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFacebook, faInstagram, faLinkedinIn } from '@fortawesome/free-brands-svg-icons'
import './footer.scss'

const Footer = () => (
  <footer className="footer">
    <div className="container footer__inner">
      <p className="footer__brand">AMOUR</p>
      <p className="footer__legal">
        FINLAND · © {new Date().getFullYear()} AMOUR <small>All rights reserved</small> ·{' '}
        <Link to="/credits">Photo credits</Link>
      </p>
      <ul className="footer__menu">
        <li>
          <FontAwesomeIcon icon={faInstagram} aria-hidden="true" />
        </li>
        <li>
          <FontAwesomeIcon icon={faFacebook} aria-hidden="true" />
        </li>
        <li>
          <FontAwesomeIcon icon={faLinkedinIn} aria-hidden="true" />
        </li>
      </ul>
    </div>
  </footer>
)

export default Footer
