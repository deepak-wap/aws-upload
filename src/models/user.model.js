import { model, Schema } from "mongoose";

const userSchema = new Schema({
    email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        unique: true,
        index: true
    },
    isEmailVerified: {
        type: Boolean,
        default: false
    },
    password: {
        type: String,
        required: true,
        select: false
    },
    countryCode: {
        type: String,
        default: "",
        trim: true,
    },
    phone: {
        type: String,
        default: "",
        trim: true,
    },
    isPhoneVerified: {
        type: Boolean,
        default: false
    },
    role: {
        type: String,
        required: true,
        enum: ['user', 'admin']
    },
    isDeleted: {
        type: Boolean,
        default: false
    },
    deletedAt: {
        type: Date,
        default: null
    },
    isActive: {
        type: Boolean,
        default: true
    },
    deviceType: {
        type: String,
        default: null,
        enum: ['web', 'android', 'ios']
    },
    deviceToken: {
        type: String,
        default: ""
    },
    lastLoginAt: {
        type: Date,
        default: null
    },
}, { timestamps: true });

userSchema.pre("save", async function (next) {
    try {
        // Hash password if modified
        if (this.isModified("password")) {
            this.password = await bcrypt.hash(this.password, 10);
        }

        return next();
    } catch (error) {
        return next(error);
    }
});

userSchema.pre("findOneAndUpdate", async function (next) {
    const update = this.getUpdate();

    const password = update.password ?? update.$set?.password ?? update.$setOnInsert?.password;

    if (password) {
        const hashed = await bcrypt.hash(password, 10);

        if (update.password) update.password = hashed;
        if (update.$set) update.$set.password = hashed;
    }

    next();
});

userSchema.methods.isCorrectPassword = async function (typedPassword) {
    if (!this.password) {
        throw new Error("Password not selected");
    }
    return await bcrypt.compare(typedPassword, this.password);
};

// Soft delete method
userSchema.methods.deleteUser = function () {
    if (this.isDeleted) return this;

    this.isDeleted = true;
    this.deletedAt = new Date();
    this.isActive = false;

    return this.save();
};

userSchema.methods.restoreUser = function () {
    this.isDeleted = false;
    this.deletedAt = null;
    this.isActive = true;

    return this.save();
};

const UserModel = model("User", userSchema);

export default UserModel;