import { AppDataSource } from "../../config/data-source";
import { UserMaster } from "../../models/UserMaster";

export const AuthService = {
    findUserForRegister: async (username: string) => {
        const userRepository = AppDataSource.getRepository(UserMaster);
        return await userRepository.findOne({
            where: { username },
            select: { user_id: true }
        });
    },

    findUserForLogin: async (username: string) => {
        const userRepository = AppDataSource.getRepository(UserMaster);
        return await userRepository.findOne({
            where: { username },
            select: {
                user_id: true,
                username: true,
                password: true,
                active: true,
                login_failure_count: true,
                name: true,
                user_level: true,
                first_login_flag: true,
                last_login_dt: true
            }
        });
    },

    findUserById: async (user_id: number) => {
        const userRepository = AppDataSource.getRepository(UserMaster);
        return await userRepository.findOne({
            where: { user_id },
            select: {
                user_id: true,
                username: true,
                name: true,
                user_level: true,
                active: true,
            }
        });
    },

    createUser: async (userData: Partial<UserMaster>) => {
        const userRepository = AppDataSource.getRepository(UserMaster);
        const newUser = userRepository.create(userData);
        return await userRepository.save(newUser);
    },

    updateUser: async (user: UserMaster) => {
        const userRepository = AppDataSource.getRepository(UserMaster);
        return await userRepository.save(user);
    }
};
