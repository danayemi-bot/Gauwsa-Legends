import type { Request,Response,NextFunction } from "express";
import jwt from 'jsonwebtoken';

// We extend the Express Request type so TypeScript knows we added a 'user' property
export interface AuthRequest extends Request {
    user?:{userId:string; role:string};
}

export const authenticateToken=(req:AuthRequest, res:Response, next: NextFunction) => {
    //Get the tokens  from the headers 
    const authHeader=req.headers["authorization"];
    const token=authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({error: "Access denied, no token provided."});
    }

    try {
        //verify the token using our secret key
        const secret = process.env.JWT_SECRET || 'gauwsa-dev-secret-change-in-production';
        const decoded=jwt.verify(token, secret) as {userId:string, role: string};

        // 3. Attach the user data to the request object so the next route can use it
        req.user=decoded;
        
        //Let them pass to next root 
        next();

    } catch(error) {
        return res.status(401).json({error: "Invalid or expired token"});

    }
    

};

