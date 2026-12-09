import { Navigate, useParams } from 'react-router'
import Page from '../../components/Page'
import UserAccountNavigation from '../../components/UserAccountNavigation'
import UserDataForm from '../../components/UserDataForm'
import UpdatePasswordForm from '../../components/UpdatePasswordForm'
import { useMe } from '../../hooks/useAuth'
import './userProfile.scss'

export default function UserProfile() {
  const { userId } = useParams()
  const { data: user } = useMe()
  if (!user) return null // RequireAuth guarantees a user; this keeps types honest
  if (userId !== user._id) return <Navigate to={`/user/${user._id}`} replace />

  return (
    <Page title="MY ACCOUNT" className="profile__wrapper" footer={false}>
      <div className="profile__content">
        <h1>MY ACCOUNT</h1>
        <hr />
        <div className="account__container">
          <UserAccountNavigation />
          <div className="account__form-wrapper">
            <UserDataForm key={user._id} user={user} />
            {!user.google && <UpdatePasswordForm userId={user._id} />}
          </div>
        </div>
      </div>
    </Page>
  )
}
