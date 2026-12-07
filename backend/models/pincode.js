import mongoose from "mongoose";

const pincodeSchema = new mongoose.Schema(
  {
    pincode: {
      type: String,
      required: [true, "PIN code is required"],
      unique: true,
      trim: true,
      match: [/^[1-9][0-9]{5}$/, "Please enter a valid 6-digit Indian PIN code"],
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
    },
    state: {
      type: String,
      required: [true, "State is required"],
      trim: true,
    },
    estimatedDays: {
      type: String,
      default: "3-5 Days",
      trim: true,
    },
    deliveryAvailable: {
      type: Boolean,
      default: true,
    },
    installationAvailable: {
      type: Boolean,
      default: true,
    },
    whiteGlove: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const Pincode = mongoose.model("Pincode", pincodeSchema);

export default Pincode;
