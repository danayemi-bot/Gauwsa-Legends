import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from './db.js';
import jwt from 'jsonwebtoken';
import 'dotenv/config';
import multer from 'multer';
import { authenticateToken, type AuthRequest } from './middleware/auth.middleware.js';
import cors from 'cors';
import { upload } from './middleware/upload.middleware.js';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { sendEmail } from './utils/email.js';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { v2 as cloudinary } from 'cloudinary';

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'gauwsa-dev-secret-change-in-production';
if (!process.env.JWT_SECRET) {
  console.warn('[AI Studio] JWT_SECRET not set — using fallback dev secret');
}

const normalizeOrigin = (url: string) => url.trim().replace(/\/$/, '');
const configuredOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map(normalizeOrigin).filter(Boolean)
  : [];
const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://localhost:3000',
  ...configuredOrigins,
]);

const isOriginAllowed = (origin: string | undefined) => {
  if (!origin) return true;
  const normalizedOrigin = normalizeOrigin(origin);
  if (configuredOrigins.length === 0) return true;
  if (allowedOrigins.has(normalizedOrigin)) return true;
  if (normalizedOrigin.endsWith('.run.app') || normalizedOrigin.startsWith('http://localhost:')) return true;
  return false;
};

const cloudinaryConfigured = Boolean(
  process.env.CLOUDINARY_URL ||
  (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET)
);

if (process.env.CLOUDINARY_URL) {
  cloudinary.config(process.env.CLOUDINARY_URL);
} else if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

app.use(cors({
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) return callback(null, true);
    return callback(new Error('Origin not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';

//Validation schema using zod
const registerSchema=z.object({
  email: z.string().trim().toLowerCase().email(),
  username: z.string().trim().min(3),
  name: z.string().trim().min(3),
  password: z.string().min(6).max(72)
});

//Register root 
app.post('/api/auth/register',async (req , res) =>{
  try{
    //validate the incoming data
    const parseData=registerSchema.safeParse(req.body);
    if(!parseData.success){
      return res.status(400).json({error:"error",details:parseData.error});
      }

      const {email, username,name,password}=parseData.data 

      //check if user exists
      const existingUser=await prisma.user.findFirst({
        where:{
          OR: [{email },{username }],
        },
      });
       if (existingUser) {
          if (existingUser.email === email) return res.status(400).json({ error: "Email already in use" });
          if (existingUser.username === username) return res.status(400).json({ error: "Username already taken" });
    }
      //hash the password 
      const hashedPassword= await bcrypt.hash(password,10)

      //save to database
      const newUser=await prisma.user.create({
        data:{
          email,
          username,
          name,
          password:hashedPassword,
        },

      }) ;

      //send response and not password
      res.status(201).json({
        message:"User registered successfully",
        user:{id:newUser.id, email:newUser.email, name:newUser.name}
      });

  } catch(error){
    console.error(error);
    res.status(500).json({error:"Something went wrong"})
  }

});



//Login route
const loginSchema=z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(72),
});

app.post('/api/auth/login', async(req,res) =>{
   try{
    //validate incoming data
    const parsedData=loginSchema.safeParse(req.body);
    if(!parsedData.success) {
      return res.status(400).json({error:"Invalid data", details:parsedData.error});
    }
    const {email, password} =parsedData.data

    // Find the user in the database
    const user=await prisma.user.findUnique({where:{email}});
    if(!user){
      return res.status(401).json({error:"Wrong email or password"})
    }

    //Compare the provided password wotj hashed password in the database
    const isValidPassword=await bcrypt.compare(password,user.password);
    if(!isValidPassword) {
      return res.status(401).json({error:"Wrong email or password"});
    }

    //create the jwt token for every sign in 
    const token=jwt.sign(
      {userId:user.id, role: user.role },
      JWT_SECRET,
      {expiresIn:'1d'},
    );

    //sending back the token to the client , that is the react frontend
    res.status(201).json({
      message: "Login successful",
      token,
      user:{id:user.id, email:user.email, name:user.name, username:user.username, role:user.role}
    });

   } catch(error){
    console.log(error);
    res.status(500).json({error: "Something went wrong on the server"});
    
   }

});

// Forgot password: always return the same response to prevent account enumeration
const forgotPasswordSchema = z.object({ email: z.string().trim().toLowerCase().email() });

app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Please enter a valid email address' });

    const email = parsed.data.email;
    if (!checkForgotRateLimit(email)) {
      return res.status(429).json({ error: 'Too many reset requests. Please try again later.' });
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetPasswordTokenHash: tokenHash,
          resetPasswordExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
        },
      });

      const clientUrl = (process.env.CLIENT_URL?.split(',')[0]?.trim()) || 'http://localhost:5173';
      const resetUrl = `${clientUrl}/reset-password?token=${rawToken}`;

      try {
        await sendEmail(
          user.email,
          'Reset your GAUWSA password',
          `We received a request to reset your password.\n\nReset it within 30 minutes using this link:\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
        );
      } catch (emailError) {
        console.error('Password reset email failed:', emailError);
      }
    }

    res.json({ message: 'If an account exists for that email, a password reset link has been sent.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to process the password reset request' });
  }
});

const resetPasswordSchema = z.object({
  token: z.string().min(20),
  password: z.string().min(6).max(72),
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Password must be at least 6 characters and the reset token is required' });
    }

    const tokenHash = crypto.createHash('sha256').update(parsed.data.token).digest('hex');
    const user = await prisma.user.findFirst({
      where: {
        resetPasswordTokenHash: tokenHash,
        resetPasswordExpiresAt: { gt: new Date() },
      },
    });

    if (!user) return res.status(400).json({ error: 'This reset link is invalid or has expired' });

    const hashedPassword = await bcrypt.hash(parsed.data.password, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetPasswordTokenHash: null,
        resetPasswordExpiresAt: null,
      },
    });

    res.json({ message: 'Password reset successful. You can now log in.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to reset password' });
  }
});

// A protected route for the authenticated user
app.get('/api/users/me', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ error: 'Unauthorized' });

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });

    if (!user) return res.status(404).json({ error: 'User not found' });
    return res.json({ message: 'Welcome to our profile', user });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Server Error' });
  }
});

// Protected photo upload
app.post('/api/media/upload', authenticateToken, upload.single('image'), async (req: AuthRequest, res) => {
  try {
    if (req.user!.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Only admins can upload photos' });
    }

    if (!req.file) return res.status(400).json({ error: 'No image provided' });

    const titleResult = z.object({ title: z.string().trim().max(120).optional() }).safeParse(req.body);
    const title = titleResult.success ? titleResult.data.title : undefined;

    if (!cloudinaryConfigured) {
      return res.status(503).json({ error: 'Photo uploads are unavailable until Cloudinary is configured' });
    }

    const uploadResult = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'gauwsa', resource_type: 'image' },
        (error, result) => error || !result
          ? reject(error || new Error('Cloudinary upload failed'))
          : resolve({ secure_url: result.secure_url, public_id: result.public_id }),
      );
      stream.end(req.file!.buffer);
    });

    const newMedia = await prisma.media.create({
      data: {
        url: uploadResult.secure_url,
        publicId: uploadResult.public_id,
        title: title || null,
        type: 'IMAGE',
        userId: req.user!.userId,
      },
    });

    return res.status(201).json({ message: 'Image uploaded successfully', media: newMedia });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Upload failed' });
  }
});

// Public Route: Get all images
app.get('/api/media', async (req, res) => {
  try {
    const images = await prisma.media.findMany({
      include: { user: { select: { username: true, name: true } } },
      orderBy: { createdAt: 'desc' }
    });
    res.json(images);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch images" });
  }
});

//create an HTTP server and attach socket.io to it.
const httpServer = createServer(app);
const io=new Server(httpServer,{
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) return callback(null, true);
      return callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET","POST"]
  }
});



// Socket.io Middleware: Authenticate the user via JWT
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error("Authentication error"));

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string, role: string };
    socket.data.user = decoded; // Attach user data to the socket
    next();
  } catch (err) {
    next(new Error("Authentication error"));
  }
});

// Socket.io Connection Handler
io.on('connection', async (socket) => {
  console.log(`User connected: ${socket.data.user.userId}`);

  // 1. Send the last 50 messages to the newly connected user
  const history = await prisma.message.findMany({
    take: 50,
    orderBy: { createdAt: 'asc' },
    include: { user: { select: { username: true, name: true } } }
  });
  socket.emit('chat_history', history);

  // 2. Listen for new messages
  socket.on('send_message', async (data) => {
    try {
      const parsed = z.object({ content: z.string().trim().min(1).max(2000) }).safeParse(data);
      if (!parsed.success) return;
      const { content } = parsed.data;

      // Save to database
      const newMessage = await prisma.message.create({
        data: {
          content,
          userId: socket.data.user.userId,
        },
        include: { user: { select: { username: true, name: true } } }
      });

      // Broadcast the message to ALL connected clients
      io.emit('receive_message', newMessage);
    } catch (error) {
      console.error("Failed to save message", error);
    }
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.data.user.userId}`);
  });
});



// 1. GET all members (Public or Protected? Let's make it protected so only logged-in users see official data)
app.get('/api/members', authenticateToken, async (req, res) => {
  try {
    const members = await prisma.memberProfile.findMany({
      include: {
        user: { select: { name: true, email: true } }
      },
      orderBy: { role: 'asc' } // Admins/Chairs at the top
    });
    res.json(members);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch members" });
  }
});

// 2. POST Create your own profile
const profileSchema = z.object({
  regNo: z.string().trim().min(3).max(50),
  phoneNo: z.string().trim().min(10).max(30),
  course: z.string().trim().min(2).max(100),
});

app.post('/api/members/profile', authenticateToken, async (req: AuthRequest, res) => {
  try {
    const parsedData = profileSchema.safeParse(req.body);
    if (!parsedData.success) return res.status(400).json({ error: "Invalid data" });

    const { regNo, phoneNo, course } = parsedData.data;

    // Check if they already have a profile
    const existing = await prisma.memberProfile.findUnique({
      where: { userId: req.user!.userId }
    });
    
    if (existing) return res.status(400).json({ error: "Profile already exists" });

    const newProfile = await prisma.memberProfile.create({
      data: {
        regNo,
        phoneNo,
        course,
        userId: req.user!.userId,
      }
    });

    res.status(201).json(newProfile);
  } catch (error: unknown) {
    if (isDuplicateKeyError(error)) return res.status(400).json({ error: "Reg No already exists" });
    res.status(500).json({ error: "Failed to create profile" });
  }
});

// 3. PUT Update a profile (Admin or Owner only)
app.put('/api/members/profile/:id', authenticateToken, async (req: AuthRequest, res) => {
  try {
     const idParam = req.params.id;

        if (typeof idParam !== "string") {
        return res.status(400).json({ error: "Invalid profile ID" });
        }

    const id = idParam;

    const { regNo, phoneNo, course, role } = req.body;

    const profile = await prisma.memberProfile.findUnique({ where: { id } });
    if (!profile) return res.status(404).json({ error: "Profile not found" });

    // PERMISSION CHECK: Are you the admin, or do you own this profile?
    const isAdmin = req.user!.role === 'ADMIN';
    const isOwner = profile.userId === req.user!.userId;

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ error: "You can only edit your own profile" });
    }

    // If a normal member tries to change their 'role' to 'Chair', block it!
    let newRole = profile.role;
    if (isAdmin && role) {
      newRole = role; // Only admins can change roles
    }

    const updatedProfile = await prisma.memberProfile.update({
      where: { id },
      data: {
        regNo: regNo || profile.regNo,
        phoneNo: phoneNo || profile.phoneNo,
        course: course || profile.course,
        role: newRole
      },
      include: { user: { select: { name: true } } }
    });

    res.json(updatedProfile);
  } catch (error: unknown) {
    if (isDuplicateKeyError(error)) return res.status(400).json({ error: "Reg No already exists" });
    res.status(500).json({ error: "Failed to update profile" });
  }
});

// Add this after your other routes (e.g., below the media routes)

// 1. Get all notifications (Everyone can see this)
app.get('/api/notifications', authenticateToken, async (req, res) => {
  try {
    const notifications = await prisma.notification.findMany({
      orderBy: { createdAt: 'desc' } // Newest first
    });
    res.json(notifications);
  } catch (error) {
    console.error("Failed to fetch notifications:", error);
    res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

// 2. Create a notification (ADMIN ONLY)
app.post('/api/notifications', authenticateToken, async (req: AuthRequest, res) => {
  try {
    // SECURITY: Check if the user is an Admin
    if (req.user!.role !== 'ADMIN') {
      return res.status(403).json({ error: "Only admins can send notifications" });
    }

    const parsed = z.object({
      title: z.string().trim().min(1).max(120),
      message: z.string().trim().min(1).max(2000),
    }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Title and message are required and must be valid' });
    }
    const { title, message } = parsed.data;

    const newNotification = await prisma.notification.create({
      data: { title, message }
    });

    io.emit('new_notification',newNotification);// Broadcast to all connected clients via Socket.io 

    // NEW: Send Emails to ALL users
    const allUsers = await prisma.user.findMany({ select: { email: true } });
    for (const u of allUsers) {
      try {
        await sendEmail(u.email, title, message);
      } catch (emailError) {
        console.error(`Notification email failed for ${u.email}:`, emailError);
      }
    }

    res.status(201).json(newNotification);
  } catch (error) {
    res.status(500).json({ error: "Failed to create notification" });
  }
});

// 1. GET the Association Profile (Everyone can view)
app.get('/api/association', authenticateToken, async (req, res) => {
  try {
    // Try to find the profile
    let profile = await prisma.associationProfile.findUnique({
      where: { id: 'main-profile' }
    });

    // If it doesn't exist yet (first time loading), create an empty one
    if (!profile) {
      profile = await prisma.associationProfile.create({
        data: { id: 'main-profile' }
      });
    }

    res.json(profile);
  } catch (error) {
    console.error("Failed to fetch association profile:", error);
    res.status(500).json({ error: "Failed to fetch association profile" });
  }
});

// 2. PUT (Update) the Association Profile (ADMIN ONLY)
app.put('/api/association', authenticateToken, async (req: AuthRequest, res) => {
  try {
    // SECURITY: Check if the user is an Admin
    if (req.user!.role !== 'ADMIN') {
      return res.status(403).json({ error: "Only admins can edit the association profile" });
    }

    // We accept all these fields from the frontend
    const { 
      realName, nickname, firstBorn, lastBorn, mostHandsome, 
      mostBeautiful, sharpGirl, sharpBoy, lifeOfTheParty, theSponsor,
      bestChineseSpeakers, bestMoment, worstMoment, mostChaotic, treasurersNightmare,
    } = req.body;

    const updatedProfile = await prisma.associationProfile.upsert({
      where: { id: 'main-profile' },
      update: {
        realName, nickname, firstBorn, lastBorn, mostHandsome, 
        mostBeautiful, sharpGirl, sharpBoy, lifeOfTheParty, theSponsor,
        bestChineseSpeakers, bestMoment, worstMoment, mostChaotic, treasurersNightmare 
      },
      create: {
        id: 'main-profile',
        realName, nickname, firstBorn, lastBorn, mostHandsome, 
        mostBeautiful, sharpGirl, sharpBoy, lifeOfTheParty, theSponsor,
        bestChineseSpeakers, bestMoment, worstMoment, mostChaotic, treasurersNightmare
      }
    });

    res.json(updatedProfile);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update association profile" });
  }
});

// 
app.delete('/api/media/:id', authenticateToken, async (req: AuthRequest, res) => {
  try {
    if (req.user!.role !== 'ADMIN') {
      return res.status(403).json({ error: "Only admins can delete photos" });
    }

    const mediaId = req.params.id;
    if (typeof mediaId !== 'string') {
      return res.status(400).json({ error: "Invalid media id" });
    }

    const mediaItem = await prisma.media.findUnique({ where: { id: mediaId } });
    if (!mediaItem) {
      return res.status(404).json({ error: "Image not found" });
    }

    await prisma.media.delete({ where: { id: mediaId } });

    if (mediaItem.publicId) {
      await cloudinary.uploader.destroy(mediaItem.publicId).catch((error) => {
        console.error('Failed to delete Cloudinary image:', error);
      });
    }

    res.json({ message: "Image deleted successfully" });
  } catch (error) {
    console.error("Failed to delete media:", error);
    res.status(500).json({ error: "Failed to delete image" });
  }
});

// Rate limiter for forgot password requests
const forgotAttempts = new Map<string, { count: number; expiresAt: number }>();
const checkForgotRateLimit = (email: string) => {
  const now = Date.now();
  const record = forgotAttempts.get(email);
  if (!record || record.expiresAt <= now) {
    forgotAttempts.set(email, { count: 1, expiresAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (record.count >= 5) return false;
  record.count += 1;
  return true;
};

// Serve built React frontend in production / AI Studio unified runtime
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/socket.io')) {
      return res.sendFile(path.join(clientDistPath, 'index.html'));
    }
    return next();
  });
}

// Final Express error handler: keep unexpected failures out of HTTP responses.
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof Error && error.message.includes('Only images')) {
    return res.status(400).json({ error: 'Only image files are allowed' });
  }
  if (error instanceof Error && error.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed' });
  }
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'Image must be 5 MB or smaller' });
    }
    return res.status(400).json({ error: 'Invalid image upload' });
  }
  console.error('Unhandled request error:', error);
  return res.status(500).json({ error: 'Something went wrong' });
});

const server = httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on http://0.0.0.0:${PORT}`);
});

const shutdown = async (signal: string) => {
  console.log(`${signal} received; closing server`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));





