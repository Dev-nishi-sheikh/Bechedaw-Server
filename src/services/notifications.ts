import { Notification, User } from '../models/index.js';

export async function notifyAdmins(title:string,message:string,href:string){const admins=await User.find({role:'admin',banned:{$ne:true}}).select('_id').lean();if(!admins.length)return;await Notification.insertMany(admins.map(admin=>({user:admin._id,title,message,href})));}
