import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFacebook, faInstagram, faLinkedinIn } from '@fortawesome/free-brands-svg-icons'
import './footer.scss'

const Footer = () => (
  <div className="footer">
    <p className="footer__intro">FINLAND</p>
    <p className="footer__intro">
      © {new Date().getFullYear()} AMOUR <small>All rights reserved</small>
    </p>
    <ul className="footer__menu">
      <li className="footer__menu__icon">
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
)

export default Footer
