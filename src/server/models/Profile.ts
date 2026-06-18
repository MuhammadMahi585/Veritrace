import mongoose, { Schema, Document, Model } from "mongoose";

export interface IProfile extends Document {
  user: mongoose.Types.ObjectId;
  pfpUrl: string;
  bio: string;
  birthdate?: Date;
  organisation: string;
  address: string;
  mobileNavStyle?: "hamburger" | "horizontal";
  createdAt: Date;
  updatedAt: Date;
}

const profileSchema = new Schema<IProfile>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    pfpUrl: { type: String, default: "" },
    bio: { type: String, default: "" },
    birthdate: { type: Date },
    organisation: { type: String, default: "" },
    address: { type: String, default: "" },
    mobileNavStyle: { type: String, enum: ["hamburger", "horizontal"], default: "hamburger" },
  },
  { timestamps: true }
);

// Clear the model from cache in development to ensure schema changes are picked up
if (process.env.NODE_ENV === "development") {
  delete mongoose.models.Profile;
}

const Profile: Model<IProfile> =
  mongoose.models.Profile || mongoose.model<IProfile>("Profile", profileSchema);

export default Profile;
