import { useEffect, useRef, useState } from "react"
import { User, Mail, Settings, Bell, Shield } from "lucide-react"
import axios from "axios"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { profileService, ProfileResponse } from "../services/profileService"

type PreferenceKey = "expiryNotifications" | "emailNotifications" | "recipeSuggestions"

const getErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) return error.response?.data?.message || fallback
  return fallback
}

function Profile() {
  const [profile, setProfile] = useState<ProfileResponse | null>(null)
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [loadingProfile, setLoadingProfile] = useState(true)
  const [profileError, setProfileError] = useState("")
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMessage, setProfileMessage] = useState("")
  const [savingPreference, setSavingPreference] = useState<PreferenceKey | null>(null)
  const [preferenceError, setPreferenceError] = useState("")
  const [preferenceMessage, setPreferenceMessage] = useState("")
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [photoError, setPhotoError] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [changingPassword, setChangingPassword] = useState(false)
  const [passwordMessage, setPasswordMessage] = useState("")
  const [passwordError, setPasswordError] = useState("")
  const photoInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const loadedProfile = await profileService.getProfile()
        setProfile(loadedProfile)
        setName(loadedProfile.name)
        setPhone(loadedProfile.phone || "")
      } catch (error) {
        setProfileError(getErrorMessage(error, "Failed to load profile. Please try again."))
      } finally {
        setLoadingProfile(false)
      }
    }
    void loadProfile()
  }, [])

  const saveProfile = async () => {
    if (!name.trim()) {
      setProfileError("Full name is required.")
      return
    }
    setSavingProfile(true)
    setProfileError("")
    setProfileMessage("")
    try {
      const updatedProfile = await profileService.updateProfile({ name: name.trim(), phone: phone.trim() })
      setProfile(updatedProfile)
      setName(updatedProfile.name)
      setPhone(updatedProfile.phone || "")
      const storedUser = localStorage.getItem("user")
      if (storedUser) {
        localStorage.setItem("user", JSON.stringify({ ...JSON.parse(storedUser), name: updatedProfile.name }))
      }
      setProfileMessage("Profile saved successfully.")
    } catch (error) {
      setProfileError(getErrorMessage(error, "Failed to save profile. Please try again."))
    } finally {
      setSavingProfile(false)
    }
  }

  const savePreference = async (key: PreferenceKey, value: boolean) => {
    setSavingPreference(key)
    setPreferenceError("")
    setPreferenceMessage("")
    try {
      const updatedProfile = await profileService.updatePreference({ [key]: value })
      setProfile(updatedProfile)
      setPreferenceMessage("Preferences saved successfully.")
    } catch (error) {
      setPreferenceError(getErrorMessage(error, "Failed to update preferences. Please try again."))
    } finally {
      setSavingPreference(null)
    }
  }

  const uploadPhoto = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setPhotoError("Please choose an image file.")
      return
    }
    setUploadingPhoto(true)
    setPhotoError("")
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const updatedProfile = await profileService.updatePhoto(String(reader.result))
        setProfile(updatedProfile)
      } catch (error) {
        setPhotoError(getErrorMessage(error, "Failed to upload profile photo. Please try again."))
      } finally {
        setUploadingPhoto(false)
      }
    }
    reader.onerror = () => {
      setPhotoError("Failed to upload profile photo. Please try again.")
      setUploadingPhoto(false)
    }
    reader.readAsDataURL(file)
  }

  const changePassword = async () => {
    setPasswordMessage("")
    setPasswordError("")
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Current password, new password, and confirmation are required.")
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.")
      return
    }
    setChangingPassword(true)
    try {
      await profileService.updatePassword({ currentPassword, newPassword, confirmPassword })
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setPasswordMessage("Password updated successfully.")
    } catch (error) {
      setPasswordError(getErrorMessage(error, "Failed to update password. Please check your current password and try again."))
    } finally {
      setChangingPassword(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-green-900 mb-2">Profile</h1>
        <p className="text-green-600">Manage your account settings</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="border-green-200 lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-green-900">Profile Picture</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center space-y-4">
            <div className="w-24 h-24 bg-green-200 rounded-full flex items-center justify-center overflow-hidden">
              {profile?.profileImage ? <img src={profile.profileImage} alt="Profile" className="w-full h-full object-cover" /> : <User className="w-12 h-12 text-green-600" />}
            </div>
            <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => event.target.files?.[0] && uploadPhoto(event.target.files[0])} />
            <Button type="button" variant="outline" disabled={uploadingPhoto} onClick={() => photoInputRef.current?.click()} className="border-green-600 text-green-600 hover:bg-green-50">
              {uploadingPhoto ? "Uploading..." : "Change Photo"}
            </Button>
            {photoError && <p className="text-sm text-red-600">{photoError}</p>}
          </CardContent>
        </Card>

        <Card className="border-green-200 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-green-900">Personal Information</CardTitle>
            <CardDescription className="text-green-600">
              Update your personal details
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <Input id="name" value={name} disabled={loadingProfile} onChange={(event) => setName(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={profile?.email || ""} readOnly disabled={loadingProfile} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input id="phone" placeholder="+1 234 567 8900" value={phone} disabled={loadingProfile} onChange={(event) => setPhone(event.target.value)} />
            </div>
            <Button type="button" disabled={savingProfile || loadingProfile} onClick={saveProfile} className="bg-green-600 hover:bg-green-700">
              {savingProfile ? "Saving..." : "Save Changes"}
            </Button>
            {profileError && <p className="text-sm text-red-600">{profileError}</p>}
            {profileMessage && <p className="text-sm text-green-600">{profileMessage}</p>}
          </CardContent>
        </Card>
      </div>

      <Card className="border-green-200">
        <CardHeader>
          <CardTitle className="text-green-900">Preferences</CardTitle>
          <CardDescription className="text-green-600">
            Customize your experience
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <Bell className="w-5 h-5 text-green-600" />
              <div>
                <p className="font-medium text-green-900">Expiry Notifications</p>
                <p className="text-sm text-green-600">Get notified before items expire</p>
              </div>
            </div>
            <input type="checkbox" checked={profile?.expiryNotifications || false} disabled={!profile || savingPreference === "expiryNotifications"} onChange={(event) => savePreference("expiryNotifications", event.target.checked)} className="rounded border-green-300 text-green-600 focus:ring-green-500" />
          </div>

          <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <Mail className="w-5 h-5 text-green-600" />
              <div>
                <p className="font-medium text-green-900">Email Notifications</p>
                <p className="text-sm text-green-600">Receive updates via email</p>
              </div>
            </div>
            <input type="checkbox" checked={profile?.emailNotifications || false} disabled={!profile || savingPreference === "emailNotifications"} onChange={(event) => savePreference("emailNotifications", event.target.checked)} className="rounded border-green-300 text-green-600 focus:ring-green-500" />
          </div>

          <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <Settings className="w-5 h-5 text-green-600" />
              <div>
                <p className="font-medium text-green-900">Recipe Suggestions</p>
                <p className="text-sm text-green-600">AI-powered recipe recommendations</p>
              </div>
            </div>
            <input type="checkbox" checked={profile?.recipeSuggestions || false} disabled={!profile || savingPreference === "recipeSuggestions"} onChange={(event) => savePreference("recipeSuggestions", event.target.checked)} className="rounded border-green-300 text-green-600 focus:ring-green-500" />
          </div>
          {preferenceError && <p className="text-sm text-red-600">{preferenceError}</p>}
          {preferenceMessage && <p className="text-sm text-green-600">{preferenceMessage}</p>}
        </CardContent>
      </Card>

      <Card className="border-green-200">
        <CardHeader>
          <CardTitle className="text-green-900">Security</CardTitle>
          <CardDescription className="text-green-600">
            Manage your password and security settings
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="current-password">Current Password</Label>
              <Input id="current-password" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
            </div>
            <div></div>
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <Input id="new-password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm New Password</Label>
              <Input id="confirm-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
            </div>
          </div>
          <Button type="button" variant="outline" disabled={changingPassword} onClick={changePassword} className="border-green-600 text-green-600 hover:bg-green-50">
            <Shield className="w-4 h-4 mr-2" />
            {changingPassword ? "Updating..." : "Update Password"}
          </Button>
          {passwordError && <p className="text-sm text-red-600">{passwordError}</p>}
          {passwordMessage && <p className="text-sm text-green-600">{passwordMessage}</p>}
        </CardContent>
      </Card>
    </div>
  )
}

export default Profile
