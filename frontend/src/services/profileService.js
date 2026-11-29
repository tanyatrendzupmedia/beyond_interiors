/**
 * Customer Profile & Address Service
 * Manages customer personal information, delivery addresses, and default address flags.
 * Directly synchronized with backend User model (backend/models/user.js) and Auth API.
 */
import axiosClient from "../api/axiosClient.js";

const STORAGE_KEY = "beyond_interiors_profile_v1";

const DEFAULT_PROFILE = {
  _id: "usr-aditya-01",
  name: "Aditya Sharma",
  email: "aditya.sharma@example.com",
  phone: "9876543210",
  role: "customer",
  createdAt: "2024-03-15T10:30:00.000Z",
  addresses: [
    {
      _id: "addr-001",
      fullName: "Aditya Sharma",
      phone: "9876543210",
      street: "Villa 14, The Grand Arch, Golf Course Extension Road",
      landmark: "Near Sector 58 Club House",
      city: "Gurugram",
      state: "Haryana",
      pinCode: "122002",
      isDefault: true,
    },
    {
      _id: "addr-002",
      fullName: "Aditya Sharma (Office)",
      phone: "9876543210",
      street: "Level 9, Horizon Two, One Horizon Centre, Golf Course Road",
      landmark: "Opposite DLF Phase 5",
      city: "Gurugram",
      state: "Haryana",
      pinCode: "122002",
      isDefault: false,
    },
  ],
};

const loadProfileFromStorage = (currentAuthUser = null) => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = currentAuthUser
        ? {
            ...DEFAULT_PROFILE,
            ...currentAuthUser,
            addresses:
              currentAuthUser.addresses?.length > 0
                ? currentAuthUser.addresses
                : DEFAULT_PROFILE.addresses,
          }
        : DEFAULT_PROFILE;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (currentAuthUser) {
      return {
        ...parsed,
        name: currentAuthUser.name || parsed.name,
        email: currentAuthUser.email || parsed.email,
        phone: currentAuthUser.phone || parsed.phone,
        addresses: currentAuthUser.addresses?.length > 0 ? currentAuthUser.addresses : parsed.addresses,
      };
    }
    return parsed;
  } catch (e) {
    console.error("Failed to load profile from storage", e);
    return DEFAULT_PROFILE;
  }
};

const saveProfileToStorage = (profile) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch (e) {
    console.error("Failed to save profile to storage", e);
  }
};

export const profileService = {
  /**
   * Get active profile from backend or localStorage cache
   */
  async getProfile(currentAuthUser = null) {
    try {
      const res = await axiosClient.get("/auth/me");
      const user = res?.data?.user || res?.user;
      if (user) {
        const profile = {
          _id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone || "",
          role: user.role,
          createdAt: user.createdAt,
          addresses: Array.isArray(user.addresses) ? user.addresses : [],
        };
        saveProfileToStorage(profile);
        return profile;
      }
    } catch {
      // Fallback to local storage if offline or unauthenticated
    }
    return loadProfileFromStorage(currentAuthUser);
  },

  /**
   * Update personal details (Name, Phone) on backend
   */
  async updateDetails(details) {
    const local = loadProfileFromStorage();
    if (details.name) local.name = details.name.trim();
    if (details.phone) local.phone = details.phone.trim();
    saveProfileToStorage(local);

    try {
      const res = await axiosClient.put("/auth/profile", {
        name: details.name,
        phone: details.phone,
      });
      const updatedUser = res?.data?.user || res?.user;
      if (updatedUser) {
        const merged = {
          ...local,
          ...updatedUser,
          addresses: updatedUser.addresses || local.addresses,
        };
        saveProfileToStorage(merged);
        return merged;
      }
    } catch (err) {
      console.warn("Backend profile update fallback to local:", err.message);
    }
    return local;
  },

  /**
   * Add a new delivery address
   */
  async addAddress(addressData) {
    const profile = loadProfileFromStorage();

    const newAddress = {
      fullName: addressData.fullName.trim(),
      phone: addressData.phone.trim(),
      street: addressData.street.trim(),
      landmark: addressData.landmark ? addressData.landmark.trim() : "",
      city: addressData.city.trim(),
      state: addressData.state.trim(),
      pinCode: addressData.pinCode.trim(),
      isDefault: Boolean(addressData.isDefault || profile.addresses.length === 0),
    };

    let updatedAddresses = [...profile.addresses];
    if (newAddress.isDefault) {
      updatedAddresses = updatedAddresses.map((a) => ({ ...a, isDefault: false }));
    }
    updatedAddresses.push(newAddress);

    profile.addresses = updatedAddresses;
    saveProfileToStorage(profile);

    try {
      const res = await axiosClient.put("/auth/profile", { addresses: updatedAddresses });
      const updatedUser = res?.data?.user || res?.user;
      if (updatedUser?.addresses) {
        profile.addresses = updatedUser.addresses;
        saveProfileToStorage(profile);
      }
    } catch (err) {
      console.warn("Address sync fallback to local cache:", err.message);
    }

    return profile;
  },

  /**
   * Update an existing delivery address
   */
  async updateAddress(addressId, addressData) {
    const profile = loadProfileFromStorage();
    const index = profile.addresses.findIndex((a) => String(a._id) === String(addressId));
    if (index === -1) throw new Error("Address not found");

    let updatedAddresses = [...profile.addresses];
    if (addressData.isDefault) {
      updatedAddresses = updatedAddresses.map((a) => ({ ...a, isDefault: false }));
    }

    updatedAddresses[index] = {
      ...updatedAddresses[index],
      ...addressData,
      fullName: addressData.fullName?.trim() || updatedAddresses[index].fullName,
      phone: addressData.phone?.trim() || updatedAddresses[index].phone,
      street: addressData.street?.trim() || updatedAddresses[index].street,
      city: addressData.city?.trim() || updatedAddresses[index].city,
      state: addressData.state?.trim() || updatedAddresses[index].state,
      pinCode: addressData.pinCode?.trim() || updatedAddresses[index].pinCode,
    };

    profile.addresses = updatedAddresses;
    saveProfileToStorage(profile);

    try {
      const res = await axiosClient.put("/auth/profile", { addresses: updatedAddresses });
      const updatedUser = res?.data?.user || res?.user;
      if (updatedUser?.addresses) {
        profile.addresses = updatedUser.addresses;
        saveProfileToStorage(profile);
      }
    } catch (err) {
      console.warn("Address update fallback to local cache:", err.message);
    }

    return profile;
  },

  /**
   * Delete delivery address
   */
  async deleteAddress(addressId) {
    const profile = loadProfileFromStorage();
    let updatedAddresses = profile.addresses.filter((a) => String(a._id) !== String(addressId));
    if (updatedAddresses.length > 0 && !updatedAddresses.some((a) => a.isDefault)) {
      updatedAddresses[0].isDefault = true;
    }

    profile.addresses = updatedAddresses;
    saveProfileToStorage(profile);

    try {
      const res = await axiosClient.put("/auth/profile", { addresses: updatedAddresses });
      const updatedUser = res?.data?.user || res?.user;
      if (updatedUser?.addresses) {
        profile.addresses = updatedUser.addresses;
        saveProfileToStorage(profile);
      }
    } catch (err) {
      console.warn("Address delete fallback to local cache:", err.message);
    }

    return profile;
  },

  /**
   * Set an address as default
   */
  async setDefaultAddress(addressId) {
    const profile = loadProfileFromStorage();
    const updatedAddresses = profile.addresses.map((a) => ({
      ...a,
      isDefault: String(a._id) === String(addressId),
    }));

    profile.addresses = updatedAddresses;
    saveProfileToStorage(profile);

    try {
      const res = await axiosClient.put("/auth/profile", { addresses: updatedAddresses });
      const updatedUser = res?.data?.user || res?.user;
      if (updatedUser?.addresses) {
        profile.addresses = updatedUser.addresses;
        saveProfileToStorage(profile);
      }
    } catch (err) {
      console.warn("Set default address fallback to local cache:", err.message);
    }

    return profile;
  },
};

export default profileService;
