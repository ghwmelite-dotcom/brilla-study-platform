import {squads} from './community-squads';
import {learning} from './community-learning';
import {safety,safeText} from './community-safety';
import { Hono } from 'hono';
import type { Context } from 'hono';
import { getDemoDataFlags } from './demoUtils';
import { requireAuth } from './auth-middleware';
import { parseLimit } from './http';

import { transport, socketApp, notifyRoom, fileType, type CommunityContext } from './community-transport';
const chatApp = new Hono<CommunityContext>();
chatApp.route('/',socketApp);
// All chat routes require a verified JWT (sets userId/userRole on context).
chatApp.use('*', requireAuth);
chatApp.use('/rooms/:id/*',async(c,next)=>{
  const id=c.req.param('id');
  if(id==='browse'||c.req.path.endsWith('/messages'))return next();
  const allowed=await c.env.DB.prepare(`SELECT r.id FROM chat_rooms r WHERE r.id=? AND r.is_archived=0 AND
    ((r.type IN ('public','subject') AND ?=1) OR EXISTS(SELECT 1 FROM chat_room_members WHERE room_id=r.id AND user_id=?))
    AND NOT EXISTS(SELECT 1 FROM chat_moderation_actions WHERE user_id=? AND (room_id=r.id OR room_id IS NULL) AND is_active=1 AND action_type='ban' AND (expires_at IS NULL OR datetime(expires_at)>CURRENT_TIMESTAMP))`).bind(id,Number(c.req.path.endsWith('/join')||c.req.path.endsWith('/'+id)),c.get('userId'),c.get('userId')).first();
  if(!allowed)return c.json({success:false,error:'Room unavailable'},403);
  await next();
});
chatApp.route('/',transport);
chatApp.route('/',safety);
chatApp.route('/',learning);
chatApp.route('/',squads);

// Helper functions
function getUserId(c: Context): string | undefined {
  return c.get('userId');
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// =============================================
// ROOM ROUTES
// =============================================

// Get user's chat rooms
chatApp.get('/rooms', async (c) => {
  try {
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    // Single query: last-message and DM other-user details come from
    // correlated subqueries (same pattern as member_count/unread_count), so
    // the route issues exactly 1 query instead of 1 + 2 per room.
    //
    // Bind order (positional, by appearance in the SQL):
    //   1. unread_count sender_id != ?        -> userId
    //   2. dm_other_id     m.user_id != ?     -> userId
    //   3. dm_other_name   m.user_id != ?     -> userId
    //   4. dm_other_avatar m.user_id != ?     -> userId
    //   5. join            crm.user_id = ?    -> userId
    const rooms = await c.env.DB.prepare(`
      SELECT
        cr.id, cr.name, cr.description, cr.type, cr.subject_id, cr.exam_type_id, cr.avatar_url,
        cr.is_archived, cr.max_members, cr.created_by, cr.created_at, cr.updated_at,
        crm.role as my_role, crm.last_read_at,
        (SELECT COUNT(*) FROM chat_room_members WHERE room_id = cr.id) as member_count,
        (SELECT COUNT(*) FROM chat_messages WHERE room_id = cr.id AND created_at > crm.last_read_at AND sender_id != ?) as unread_count,
        (SELECT cm.content FROM chat_messages cm
          WHERE cm.room_id = cr.id AND cm.is_deleted = 0
          ORDER BY cm.created_at DESC LIMIT 1) as last_message_content,
        (SELECT cm.created_at FROM chat_messages cm
          WHERE cm.room_id = cr.id AND cm.is_deleted = 0
          ORDER BY cm.created_at DESC LIMIT 1) as last_message_at,
        (SELECT u.name FROM chat_messages cm JOIN users u ON u.id = cm.sender_id
          WHERE cm.room_id = cr.id AND cm.is_deleted = 0
          ORDER BY cm.created_at DESC LIMIT 1) as last_message_sender_name,
        (SELECT u.id FROM chat_room_members m JOIN users u ON u.id = m.user_id
          WHERE m.room_id = cr.id AND m.user_id != ? AND cr.type = 'dm' LIMIT 1) as dm_other_id,
        (SELECT u.name FROM chat_room_members m JOIN users u ON u.id = m.user_id
          WHERE m.room_id = cr.id AND m.user_id != ? AND cr.type = 'dm' LIMIT 1) as dm_other_name,
        (SELECT u.avatar_url FROM chat_room_members m JOIN users u ON u.id = m.user_id
          WHERE m.room_id = cr.id AND m.user_id != ? AND cr.type = 'dm' LIMIT 1) as dm_other_avatar
      FROM chat_rooms cr
      INNER JOIN chat_room_members crm ON cr.id = crm.room_id AND crm.user_id = ?
      WHERE cr.is_archived = 0
        AND (cr.type<>'dm' OR NOT EXISTS(SELECT 1 FROM chat_room_members m JOIN chat_user_blocks b
          ON (b.blocked_id=m.user_id AND b.blocker_id=crm.user_id) OR (b.blocker_id=m.user_id AND b.blocked_id=crm.user_id) WHERE m.room_id=cr.id))
      ORDER BY cr.updated_at DESC
    `).bind(userId, userId, userId, userId, userId).all();

    // Reshape flat rows into the existing response shape (client contract unchanged).
    const roomsWithDetails = rooms.results.map((room: Record<string, unknown>) => {
      const hasLastMessage = room.last_message_at != null;
      const otherUser =
        room.type === 'dm' && room.dm_other_id != null
          ? {
              id: room.dm_other_id,
              name: room.dm_other_name,
              avatarUrl: room.dm_other_avatar,
            }
          : null;

      return {
        id: room.id,
        name: room.name,
        description: room.description,
        type: room.type,
        subjectId: room.subject_id,examTypeId:room.exam_type_id,
        avatarUrl: room.avatar_url,
        isArchived: !!room.is_archived,
        maxMembers: room.max_members,
        createdBy: room.created_by,
        createdAt: room.created_at,
        updatedAt: room.updated_at,
        myRole: room.my_role,
        memberCount: room.member_count,
        unreadCount: room.unread_count || 0,
        lastMessage: hasLastMessage
          ? {
              content: room.last_message_content,
              senderName: room.last_message_sender_name,
              createdAt: room.last_message_at,
            }
          : null,
        otherUser,
      };
    });

    return c.json({ success: true, data: roomsWithDetails });
  } catch (error) {
    console.error('Error fetching rooms:', error);
    return c.json({ success: false, error: 'Failed to fetch rooms' }, 500);
  }
});

// Get public/subject rooms (for browsing)
chatApp.get('/rooms/browse', async (c) => {
  try {
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    const type = c.req.query('type') || 'public';
    const subjectId = c.req.query('subjectId');
    if(!['public','subject'].includes(type))return c.json({success:false},403);

    let query = `
      SELECT
        cr.id, cr.name, cr.description, cr.type, cr.subject_id, cr.avatar_url,
        cr.max_members, cr.created_at,
        (SELECT COUNT(*) FROM chat_room_members WHERE room_id = cr.id) as member_count,
        (SELECT 1 FROM chat_room_members WHERE room_id = cr.id AND user_id = ?) as is_member
      FROM chat_rooms cr
      WHERE cr.is_archived = 0 AND cr.type = ?
    `;

    const params: (string | number)[] = [userId, type];

    if (subjectId) {
      query += ' AND cr.subject_id = ?';
      params.push(subjectId);
    }

    query += ' ORDER BY member_count DESC LIMIT 50';

    const rooms = await c.env.DB.prepare(query).bind(...params).all();

    return c.json({
      success: true,
      data: rooms.results.map((room: Record<string, unknown>) => ({
        id: room.id,
        name: room.name,
        description: room.description,
        type: room.type,
        subjectId: room.subject_id,
        avatarUrl: room.avatar_url,
        maxMembers: room.max_members,
        memberCount: room.member_count,
        isMember: !!room.is_member,
        createdAt: room.created_at,
      })),
    });
  } catch (error) {
    console.error('Error browsing rooms:', error);
    return c.json({ success: false, error: 'Failed to browse rooms' }, 500);
  }
});

// Get room details
chatApp.get('/rooms/:id', async (c) => {
  try {
    const roomId = c.req.param('id');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    const room = await c.env.DB.prepare(`
      SELECT cr.*, crm.role as my_role
      FROM chat_rooms cr
      LEFT JOIN chat_room_members crm ON cr.id = crm.room_id AND crm.user_id = ?
      WHERE cr.id = ?
    `).bind(userId, roomId).first();

    if (!room) {
      return c.json({ success: false, error: 'Room not found' }, 404);
    }

    // Check if user is a member (required for private rooms)
    if (['private','dm'].includes(String(room.type)) && !room.my_role) {
      return c.json({ success: false, error: 'Access denied' }, 403);
    }

    // Get member count
    const memberCount = await c.env.DB.prepare(`
      SELECT COUNT(*) as count FROM chat_room_members WHERE room_id = ?
    `).bind(roomId).first();

    // Get members preview (first 5)
    const members = await c.env.DB.prepare(`
      SELECT u.id, u.name, u.avatar_url, crm.role
      FROM chat_room_members crm
      JOIN users u ON crm.user_id = u.id
      WHERE crm.room_id = ?
      ORDER BY crm.role = 'owner' DESC, crm.joined_at ASC
      LIMIT 5
    `).bind(roomId).all();

    return c.json({
      success: true,
      data: {
        id: room.id,
        name: room.name,
        description: room.description,
        type: room.type,
        subjectId: room.subject_id,
        avatarUrl: room.avatar_url,
        isArchived: !!room.is_archived,
        maxMembers: room.max_members,
        createdBy: room.created_by,
        createdAt: room.created_at,
        myRole: room.my_role,
        memberCount: memberCount?.count || 0,
        membersPreview: members.results.map((m: Record<string, unknown>) => ({
          id: m.id,
          name: m.name,
          avatarUrl: m.avatar_url,
          role: m.role,
        })),
      },
    });
  } catch (error) {
    console.error('Error fetching room:', error);
    return c.json({ success: false, error: 'Failed to fetch room' }, 500);
  }
});

// Create a new room
chatApp.post('/rooms', async (c) => {
  try {
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    const body = await c.req.json();
    const { name, description, type, subjectId, memberIds } = body;

    if(type==='subject'||subjectId||memberIds?.length||type==='private'||c.get('userRole')!=='admin')return c.json({success:false,error:'Join a moderated subject instead.'},403);
    if(typeof name!=='string'||name.length>80||!await safeText(c.env.DB,name+' '+(description||'')))return c.json({success:false,error:'Invalid room details'},400);
    if (!type || !['public', 'private', 'subject'].includes(type)) {
      return c.json({ success: false, error: 'Valid room type is required' }, 400);
    }

    if (type !== 'private' && !name?.trim()) {
      return c.json({ success: false, error: 'Room name is required' }, 400);
    }

    const roomId = generateId('room');

    // Create room
    await c.env.DB.prepare(`
      INSERT INTO chat_rooms (id, name, description, type, subject_id, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).bind(roomId, name?.trim() || null, description?.trim() || null, type, subjectId || null, userId).run();

    // Add creator as owner
    await c.env.DB.prepare(`
      INSERT INTO chat_room_members (id, room_id, user_id, role, joined_at, last_read_at)
      VALUES (?, ?, ?, 'owner', datetime('now'), datetime('now'))
    `).bind(generateId('member'), roomId, userId).run();

    // Add initial members if provided
    if (memberIds && Array.isArray(memberIds)) {
      for (const memberId of memberIds) {
        if (memberId !== userId) {
          try {
            await c.env.DB.prepare(`
              INSERT INTO chat_room_members (id, room_id, user_id, role, joined_at, last_read_at)
              VALUES (?, ?, ?, 'member', datetime('now'), datetime('now'))
            `).bind(generateId('member'), roomId, memberId).run();
          } catch {
            // Ignore duplicate member errors
          }
        }
      }
    }

    // Add system message
    await c.env.DB.prepare(`
      INSERT INTO chat_messages (id, room_id, sender_id, content, content_type, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'system', datetime('now'), datetime('now'))
    `).bind(generateId('msg'), roomId, userId, `Room "${name}" was created`).run();

    return c.json({
      success: true,
      data: {
        id: roomId,
        name,
        description,
        type,
        subjectId,
        createdBy: userId,
      },
    });
  } catch (error) {
    console.error('Error creating room:', error);
    return c.json({ success: false, error: 'Failed to create room' }, 500);
  }
});

// Join a room
chatApp.post('/rooms/:id/join', async (c) => {
  try {
    const roomId = c.req.param('id');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    // Check if room exists and is joinable
    const room = await c.env.DB.prepare(`
      SELECT * FROM chat_rooms WHERE id = ? AND is_archived = 0
    `).bind(roomId).first();

    if (!room) {
      return c.json({ success: false, error: 'Room not found' }, 404);
    }

    if (room.type === 'private') {
      return c.json({ success: false, error: 'Cannot join private room without invitation' }, 403);
    }

    if (room.type === 'dm') {
      return c.json({ success: false, error: 'Cannot join a direct message' }, 403);
    }

    // Check member count
    const memberCount = await c.env.DB.prepare(`
      SELECT COUNT(*) as count FROM chat_room_members WHERE room_id = ?
    `).bind(roomId).first();

    if ((memberCount?.count as number) >= (room.max_members as number)) {
      return c.json({ success: false, error: 'Room is full' }, 400);
    }

    // Check if already a member
    const existing = await c.env.DB.prepare(`
      SELECT id FROM chat_room_members WHERE room_id = ? AND user_id = ?
    `).bind(roomId, userId).first();

    if (existing) {
      return c.json({ success: true, message: 'Already a member' });
    }

    // Add as member
    await c.env.DB.prepare(`
      INSERT INTO chat_room_members (id, room_id, user_id, role, joined_at, last_read_at)
      VALUES (?, ?, ?, 'member', datetime('now'), datetime('now'))
    `).bind(generateId('member'), roomId, userId).run();

    // Get user name for system message
    const user = await c.env.DB.prepare(`SELECT name FROM users WHERE id = ?`).bind(userId).first();

    // Add system message
    await c.env.DB.prepare(`
      INSERT INTO chat_messages (id, room_id, sender_id, content, content_type, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'system', datetime('now'), datetime('now'))
    `).bind(generateId('msg'), roomId, userId, `${user?.name || 'A user'} joined the room`).run();

    // Update room timestamp
    await c.env.DB.prepare(`
      UPDATE chat_rooms SET updated_at = datetime('now') WHERE id = ?
    `).bind(roomId).run();

    return c.json({ success: true, message: 'Joined room successfully' });
  } catch (error) {
    console.error('Error joining room:', error);
    return c.json({ success: false, error: 'Failed to join room' }, 500);
  }
});

// Leave a room
chatApp.post('/rooms/:id/leave', async (c) => {
  try {
    const roomId = c.req.param('id');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    // Check membership
    const membership = await c.env.DB.prepare(`
      SELECT * FROM chat_room_members WHERE room_id = ? AND user_id = ?
        AND EXISTS(SELECT 1 FROM chat_rooms r WHERE r.id=chat_room_members.room_id AND r.is_archived=0
          AND (r.type<>'dm' OR NOT EXISTS(SELECT 1 FROM chat_room_members m JOIN chat_user_blocks b
            ON (b.blocked_id=m.user_id AND b.blocker_id=chat_room_members.user_id) OR (b.blocker_id=m.user_id AND b.blocked_id=chat_room_members.user_id) WHERE m.room_id=r.id)))
        AND NOT EXISTS(SELECT 1 FROM chat_moderation_actions a WHERE a.user_id=chat_room_members.user_id AND (a.room_id=chat_room_members.room_id OR a.room_id IS NULL) AND a.is_active=1 AND a.action_type='ban' AND (a.expires_at IS NULL OR datetime(a.expires_at)>CURRENT_TIMESTAMP))
    `).bind(roomId, userId).first();

    if (!membership) {
      return c.json({ success: false, error: 'Not a member of this room' }, 400);
    }

    // Get user name for system message
    const user = await c.env.DB.prepare(`SELECT name FROM users WHERE id = ?`).bind(userId).first();

    // Remove membership
    await c.env.DB.prepare(`
      DELETE FROM chat_room_members WHERE room_id = ? AND user_id = ?
    `).bind(roomId, userId).run();

    // Add system message
    await c.env.DB.prepare(`
      INSERT INTO chat_messages (id, room_id, sender_id, content, content_type, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'system', datetime('now'), datetime('now'))
    `).bind(generateId('msg'), roomId, userId, `${user?.name || 'A user'} left the room`).run();

    // If owner left and room has other members, transfer ownership
    if (membership.role === 'owner') {
      const nextOwner = await c.env.DB.prepare(`
        SELECT user_id FROM chat_room_members
        WHERE room_id = ?
        ORDER BY role = 'moderator' DESC, joined_at ASC
        LIMIT 1
      `).bind(roomId).first();

      if (nextOwner) {
        await c.env.DB.prepare(`
          UPDATE chat_room_members SET role = 'owner' WHERE room_id = ? AND user_id = ?
        `).bind(roomId, nextOwner.user_id).run();
      } else {
        // No members left, archive the room
        await c.env.DB.prepare(`
          UPDATE chat_rooms SET is_archived = 1, updated_at = datetime('now') WHERE id = ?
        `).bind(roomId).run();
      }
    }

    return c.json({ success: true, message: 'Left room successfully' });
  } catch (error) {
    console.error('Error leaving room:', error);
    return c.json({ success: false, error: 'Failed to leave room' }, 500);
  }
});

// Archive a room (owner only)
chatApp.delete('/rooms/:id', async (c) => {
  try {
    const roomId = c.req.param('id');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    // Check if user is owner
    const membership = await c.env.DB.prepare(`
      SELECT role FROM chat_room_members WHERE room_id = ? AND user_id = ?
    `).bind(roomId, userId).first();

    if (!membership || membership.role !== 'owner') {
      return c.json({ success: false, error: 'Only room owner can archive the room' }, 403);
    }

    await c.env.DB.prepare(`
      UPDATE chat_rooms SET is_archived = 1, updated_at = datetime('now') WHERE id = ?
    `).bind(roomId).run();

    return c.json({ success: true, message: 'Room archived' });
  } catch (error) {
    console.error('Error archiving room:', error);
    return c.json({ success: false, error: 'Failed to archive room' }, 500);
  }
});

// =============================================
// DIRECT MESSAGE ROUTES
// =============================================

// Start or get existing DM
chatApp.post('/dm', async (c) => {
  try {
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    const body = await c.req.json();
    const { targetUserId } = body;

    if (!targetUserId) {
      return c.json({ success: false, error: 'Target user ID is required' }, 400);
    }

    if (targetUserId === userId) {
      return c.json({ success: false, error: 'Cannot start DM with yourself' }, 400);
    }

    // Check if target user exists
    const targetUser = await c.env.DB.prepare(`
      SELECT id, name, avatar_url FROM users WHERE id = ?
    `).bind(targetUserId).first();

    if (!targetUser) {
      return c.json({ success: false, error: 'User not found' }, 404);
    }

    // Check if user is blocked
    const blocked = await c.env.DB.prepare(`
      SELECT id FROM chat_user_blocks
      WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)
    `).bind(userId, targetUserId, targetUserId, userId).first();

    if (blocked) {
      return c.json({ success: false, error: 'Cannot message this user' }, 403);
    }

    // Check if DM already exists
    const existingDm = await c.env.DB.prepare(`
      SELECT cr.id FROM chat_rooms cr
      WHERE cr.type = 'dm'
      AND EXISTS (SELECT 1 FROM chat_room_members WHERE room_id = cr.id AND user_id = ?)
      AND EXISTS (SELECT 1 FROM chat_room_members WHERE room_id = cr.id AND user_id = ?)
    `).bind(userId, targetUserId).first();

    if (existingDm) {
      return c.json({
        success: true,
        data: {
          roomId: existingDm.id,
          isNew: false,
          otherUser: {
            id: targetUser.id,
            name: targetUser.name,
            avatarUrl: targetUser.avatar_url,
          },
        },
      });
    }
    return c.json({success:false,error:'New private chats are disabled. Use a moderated subject room.'},403);
  } catch (error) {
    console.error('Error creating DM:', error);
    return c.json({ success: false, error: 'Failed to create DM' }, 500);
  }
});

// Get list of DMs
chatApp.get('/dm', async (c) => {
  try {
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    // Single query: other-user, last-message and unread-count come from
    // correlated subqueries (same pattern as GET /rooms), so the route
    // issues exactly 1 query instead of 1 + 3 per DM.
    //
    // Bind order (positional, by appearance in the SQL):
    //   1. unread_count    sender_id != ?   -> userId
    //   2. other_user_id   m.user_id != ?   -> userId
    //   3. other_user_name m.user_id != ?   -> userId
    //   4. other_avatar    m.user_id != ?   -> userId
    //   5. join            crm.user_id = ?  -> userId
    const dms = await c.env.DB.prepare(`
      SELECT
        cr.id, cr.created_at, cr.updated_at,
        crm.last_read_at,
        (SELECT u.id FROM chat_room_members m JOIN users u ON u.id = m.user_id
          WHERE m.room_id = cr.id AND m.user_id != ? LIMIT 1) as other_user_id,
        (SELECT u.name FROM chat_room_members m JOIN users u ON u.id = m.user_id
          WHERE m.room_id = cr.id AND m.user_id != ? LIMIT 1) as other_user_name,
        (SELECT u.avatar_url FROM chat_room_members m JOIN users u ON u.id = m.user_id
          WHERE m.room_id = cr.id AND m.user_id != ? LIMIT 1) as other_user_avatar,
        (SELECT cm.content FROM chat_messages cm
          WHERE cm.room_id = cr.id AND cm.is_deleted = 0
          ORDER BY cm.created_at DESC LIMIT 1) as last_message_content,
        (SELECT cm.sender_id FROM chat_messages cm
          WHERE cm.room_id = cr.id AND cm.is_deleted = 0
          ORDER BY cm.created_at DESC LIMIT 1) as last_message_sender_id,
        (SELECT cm.created_at FROM chat_messages cm
          WHERE cm.room_id = cr.id AND cm.is_deleted = 0
          ORDER BY cm.created_at DESC LIMIT 1) as last_message_at,
        (SELECT COUNT(*) FROM chat_messages
          WHERE room_id = cr.id AND created_at > crm.last_read_at AND sender_id != ?) as unread_count
      FROM chat_rooms cr
      INNER JOIN chat_room_members crm ON cr.id = crm.room_id AND crm.user_id = ?
      WHERE cr.type = 'dm' AND cr.is_archived = 0
      ORDER BY cr.updated_at DESC
      LIMIT 50
    `).bind(userId, userId, userId, userId, userId).all();

    // Reshape flat rows into the existing response shape (client contract unchanged).
    const dmsWithDetails = dms.results.map((dm: Record<string, unknown>) => ({
      roomId: dm.id,
      otherUser: dm.other_user_id != null ? {
        id: dm.other_user_id,
        name: dm.other_user_name,
        avatarUrl: dm.other_user_avatar,
      } : null,
      lastMessage: dm.last_message_at != null ? {
        content: dm.last_message_content,
        isFromMe: dm.last_message_sender_id === userId,
        createdAt: dm.last_message_at,
      } : null,
      unreadCount: dm.unread_count || 0,
      updatedAt: dm.updated_at,
    }));

    return c.json({ success: true, data: dmsWithDetails });
  } catch (error) {
    console.error('Error fetching DMs:', error);
    return c.json({ success: false, error: 'Failed to fetch DMs' }, 500);
  }
});

// =============================================
// MESSAGE ROUTES
// =============================================

// Get messages for a room
chatApp.get('/rooms/:id/messages', async (c) => {
  try {
    const roomId = c.req.param('id');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    // Verify membership
    const membership = await c.env.DB.prepare(`
      SELECT * FROM chat_room_members WHERE room_id = ? AND user_id = ?
        AND EXISTS(SELECT 1 FROM chat_rooms r WHERE r.id=chat_room_members.room_id AND r.is_archived=0
          AND (r.type<>'dm' OR NOT EXISTS(SELECT 1 FROM chat_room_members m JOIN chat_user_blocks b
            ON (b.blocked_id=m.user_id AND b.blocker_id=chat_room_members.user_id) OR (b.blocker_id=m.user_id AND b.blocked_id=chat_room_members.user_id) WHERE m.room_id=r.id)))
        AND NOT EXISTS(SELECT 1 FROM chat_moderation_actions a WHERE a.user_id=chat_room_members.user_id AND (a.room_id=chat_room_members.room_id OR a.room_id IS NULL) AND a.is_active=1 AND a.action_type='ban' AND (a.expires_at IS NULL OR datetime(a.expires_at)>CURRENT_TIMESTAMP))
    `).bind(roomId, userId).first();

    if (!membership) {
      return c.json({ success: false, error: 'Not a member of this room' }, 403);
    }

    const limit = parseLimit(c, 50);
    const before = c.req.query('before'); // For pagination

    let query = `
      SELECT
        cm.id, cm.room_id, cm.sender_id, cm.content, cm.content_type,
        cm.file_url, cm.file_name, cm.file_size, cm.reply_to_id,
        EXISTS(SELECT 1 FROM community_marks WHERE member=? AND message=cm.id) AS saved,
        EXISTS(SELECT 1 FROM community_pins p JOIN studio_access a ON p.staff=a.staff JOIN chat_rooms r ON r.subject_id=a.subject WHERE p.room=cm.room_id AND r.id=p.room AND p.message=cm.id AND cm.is_deleted=0 AND a.duty IN ('reviewer','director')) AS pinned,
        (SELECT mime FROM community_files WHERE message=cm.id) AS mime,
        EXISTS(SELECT 1 FROM community_receipts WHERE message=cm.id) AS delivered,
        EXISTS(SELECT 1 FROM community_reviews v JOIN studio_access a ON v.staff=a.staff JOIN chat_rooms r ON r.subject_id=a.subject WHERE r.id=cm.room_id AND v.message=cm.id AND a.duty IN ('reviewer','director')) AS verified,
        EXISTS(SELECT 1 FROM community_requests WHERE message=cm.id) AS requested,
        EXISTS(SELECT 1 FROM studio_access a JOIN chat_rooms r ON r.subject_id=a.subject WHERE r.id=cm.room_id AND a.staff=cm.sender_id) AS expert,
        cm.is_edited, cm.is_deleted, cm.created_at, cm.updated_at,
        u.name as sender_name, u.avatar_url as sender_avatar
      FROM chat_messages cm
      LEFT JOIN users u ON cm.sender_id = u.id
      WHERE cm.room_id = ?
    `;

    const params: (string | number)[] = [userId,roomId];

    const term=c.req.query('find')?.trim().slice(0,120);
    if(term){query+=' AND cm.is_deleted=0 AND instr(lower(cm.content),lower(?))>0';params.push(term)}
    if(c.req.query('saved')==='1'){query+=' AND cm.is_deleted=0 AND EXISTS(SELECT 1 FROM community_marks b WHERE b.message=cm.id AND b.member=?)';params.push(userId)}
    if(c.req.query('pinned')==='1')query+=' AND pinned=1';
    if (before) {
      query += ' AND cm.created_at < ?';
      params.push(before);
    }

    query += ' ORDER BY cm.created_at DESC,cm.rowid DESC LIMIT ?';
    params.push(limit);

    const messages = await c.env.DB.prepare(query).bind(...params).all();

    const messageRows = messages.results as Record<string, unknown>[];
    const messageIds = messageRows.map((m) => m.id as string);
    const replyToIds = [
      ...new Set(
        messageRows
          .map((m) => m.reply_to_id as string | null)
          .filter((id): id is string => id != null)
      ),
    ];

    // Two batched lookups replace the per-message reaction/reply queries:
    // one grouped reactions query over all message ids, one reply lookup
    // over all distinct reply_to ids. Stitched back in JS below.
    const reactionsByMessage = new Map<string, Record<string, unknown>[]>();
    const repliesById = new Map<string, Record<string, unknown>>();

    if (messageIds.length > 0) {
      const msgPlaceholders = messageIds.map(() => '?').join(',');
      const reactions = await c.env.DB.prepare(`
        SELECT message_id, emoji, COUNT(*) as count,
          GROUP_CONCAT(user_id) as user_ids
        FROM chat_message_reactions
        WHERE message_id IN (${msgPlaceholders})
        GROUP BY message_id, emoji
      `).bind(...messageIds).all();

      for (const r of reactions.results as Record<string, unknown>[]) {
        const list = reactionsByMessage.get(r.message_id as string) || [];
        list.push(r);
        reactionsByMessage.set(r.message_id as string, list);
      }
    }

    if (replyToIds.length > 0) {
      const replyPlaceholders = replyToIds.map(() => '?').join(',');
      const replies = await c.env.DB.prepare(`
        SELECT cm.id, cm.content, u.name as sender_name
        FROM chat_messages cm
        LEFT JOIN users u ON cm.sender_id = u.id
        WHERE cm.room_id=? AND cm.is_deleted=0 AND cm.id IN (${replyPlaceholders})
      `).bind(roomId,...replyToIds).all();

      for (const r of replies.results as Record<string, unknown>[]) {
        repliesById.set(r.id as string, r);
      }
    }

    // Get reactions for messages
    const messagesWithReactions = messageRows.map((msg: Record<string, unknown>) => {
        const reactions = reactionsByMessage.get(msg.id as string) || [];

        // Get reply-to message if exists
        let replyTo = null;
        if (msg.reply_to_id) {
          const reply = repliesById.get(msg.reply_to_id as string);

          if (reply) {
            replyTo = {
              id: reply.id,
              content: reply.content,
              senderName: reply.sender_name,
            };
          }
        }

        return {
          id: msg.id,
          roomId: msg.room_id,
          senderId: msg.sender_id,
          content: msg.is_deleted ? '[Message deleted]' : msg.content,
          contentType: msg.content_type,
          mime:msg.is_deleted?null:msg.mime,
          delivered:!!msg.delivered,pinned:!!msg.pinned,saved:!!msg.saved,verified:!!msg.verified,requested:!!msg.requested,expert:!!msg.expert,
          fileUrl: msg.file_url,
          fileName: msg.file_name,
          fileSize: msg.file_size,
          isEdited: !!msg.is_edited,
          isDeleted: !!msg.is_deleted,
          createdAt: msg.created_at,
          updatedAt: msg.updated_at,
          sender: {
            id: msg.sender_id,
            name: msg.sender_name,
            avatarUrl: msg.sender_avatar,
          },
          replyTo,
          reactions: reactions.map((r: Record<string, unknown>) => ({
            emoji: r.emoji,
            count: r.count,
            userIds: (r.user_ids as string)?.split(',') || [],
            hasReacted: (r.user_ids as string)?.split(',').includes(userId),
          })),
        };
      });

    // Update last read timestamp
    await c.env.DB.prepare(`
      UPDATE chat_room_members SET last_read_at = datetime('now') WHERE room_id = ? AND user_id = ?
    `).bind(roomId, userId).run();

    return c.json({
      success: true,
      data: messagesWithReactions.reverse(), // Return in chronological order
    });
  } catch (error) {
    console.error('Error fetching messages:', error);
    return c.json({ success: false, error: 'Failed to fetch messages' }, 500);
  }
});

// Send a message
chatApp.post('/rooms/:id/messages', async (c) => {
  try {
    const roomId = c.req.param('id');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    // Verify membership
    const membership = await c.env.DB.prepare(`
      SELECT * FROM chat_room_members WHERE room_id = ? AND user_id = ?
        AND EXISTS(SELECT 1 FROM chat_rooms r WHERE r.id=chat_room_members.room_id AND r.is_archived=0
          AND (r.type<>'dm' OR NOT EXISTS(SELECT 1 FROM chat_room_members m JOIN chat_user_blocks b
            ON (b.blocked_id=m.user_id AND b.blocker_id=chat_room_members.user_id) OR (b.blocker_id=m.user_id AND b.blocked_id=chat_room_members.user_id) WHERE m.room_id=r.id)))
        AND NOT EXISTS(SELECT 1 FROM chat_moderation_actions a WHERE a.user_id=chat_room_members.user_id AND (a.room_id=chat_room_members.room_id OR a.room_id IS NULL) AND a.is_active=1 AND a.action_type='ban' AND (a.expires_at IS NULL OR datetime(a.expires_at)>CURRENT_TIMESTAMP))
    `).bind(roomId, userId).first();

    if (!membership) {
      return c.json({ success: false, error: 'Not a member of this room' }, 403);
    }

    if (membership.is_muted && !membership.muted_until) return c.json({success:false,error:'Room muted'},403);
    if (membership.is_muted) {
      // Check if mute has expired
      if (membership.muted_until && new Date(membership.muted_until as string) > new Date()) {
        return c.json({ success: false, error: 'You are muted in this room' }, 403);
      }
    }

    const form=c.req.header('Content-Type')?.startsWith('multipart/form-data') ? await c.req.formData() : null;
    const body=form?Object.fromEntries(form.entries()):await c.req.json();
    const {content='',replyToId,clientId}=body;
    const file=form?.get('attachment');
    if(typeof content!=='string'||content.length>2000||(!content.trim()&&!file)||
       (clientId!==undefined&&!/^[a-f0-9-]{36}$/.test(clientId))||
       (replyToId && typeof replyToId!=='string')) return c.json({success:false,error:'Invalid message'},400);
    const messageId=clientId?'msg:'+userId+':'+clientId:generateId('msg');
    const db=c.env.DB;
    const saved=await db.prepare('SELECT room_id FROM chat_messages WHERE id=? AND sender_id=?').bind(messageId,userId).first();
    if(saved) return saved.room_id===roomId?c.json({success:true,data:{id:messageId}}):c.json({success:false},409);
    if(replyToId && !await db.prepare('SELECT id FROM chat_messages WHERE room_id=? AND id=? AND is_deleted=0').bind(roomId,replyToId).first())
      return c.json({success:false,error:'Reply unavailable'},400);
    if(!await safeText(db,content))return c.json({success:false,error:'Remove links, personal details or restricted words.'},400);
    if(await db.prepare(`SELECT 1 FROM chat_moderation_actions WHERE user_id=? AND (room_id=? OR room_id IS NULL) AND action_type='mute' AND is_active=1 AND (expires_at IS NULL OR datetime(expires_at)>CURRENT_TIMESTAMP)`).bind(userId,roomId).first())return c.json({success:false,error:'Room muted'},403);
    if(await db.prepare("SELECT 1 FROM chat_messages WHERE sender_id=? AND created_at>=datetime('now','-1 minute') LIMIT 1 OFFSET 14").bind(userId).first())return c.json({success:false,error:'Please wait a minute before posting again.'},429);
    const demo=getDemoDataFlags(userId);
    let mime:string|null=null;
    const key='community/'+crypto.randomUUID();
    if(file){
      if(!c.env.COMMUNITY_FILES||!(file instanceof File)||file.size>3*1024*1024) return c.json({success:false,error:'File unavailable or too large'},413);
      const bytes=new Uint8Array(await file.arrayBuffer());
      mime=fileType(bytes);
      if(!mime) return c.json({success:false,error:'Use a JPEG, PNG, PDF or recorded WebM note'},415);
      await c.env.COMMUNITY_FILES.put(key,bytes);
    }
    const statements=[db.prepare(`INSERT INTO chat_messages
      (id,room_id,sender_id,content,content_type,reply_to_id,is_demo_data,expires_at)
      VALUES(?,?,?,?,?,?,?,?)`).bind(messageId,roomId,userId,content.trim(),mime?(mime.startsWith('image')?'image':'file'):'text',replyToId||null,demo.is_demo_data,demo.expires_at),
      db.prepare('UPDATE chat_rooms SET updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(roomId),
      db.prepare('UPDATE chat_room_members SET last_read_at=CURRENT_TIMESTAMP WHERE room_id=? AND user_id=?').bind(roomId,userId)];
    if(mime) statements.push(db.prepare('INSERT INTO community_files VALUES(?,?,?)').bind(messageId,mime,key));
    try {await db.batch(statements);}
    catch(error){
      const existing=await db.prepare('SELECT id FROM chat_messages WHERE id=? AND sender_id=? AND room_id=?').bind(messageId,userId,roomId).first();
      if(mime&&!await db.prepare('SELECT message FROM community_files WHERE object_key=?').bind(key).first()) await c.env.COMMUNITY_FILES?.delete(key);
      if(!existing) throw error;
    }
    await notifyRoom(c.env,roomId);
    return c.json({success:true,data:{id:messageId}});
  } catch (error) {
    console.error('Error sending message:', error);
    return c.json({ success: false, error: 'Failed to send message' }, 500);
  }
});

// Edit a message
chatApp.put('/messages/:id', async (c) => {
  try {
    const messageId = c.req.param('id');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    const message = await c.env.DB.prepare(`
      SELECT * FROM chat_messages WHERE id = ? AND sender_id = ? AND is_deleted = 0 AND EXISTS(SELECT 1 FROM chat_room_members a WHERE a.user_id=chat_messages.sender_id AND a.room_id=chat_messages.room_id AND a.is_muted=0)
    `).bind(messageId, userId).first();

    if (!message) {
      return c.json({ success: false, error: 'Message not found or cannot be edited' }, 404);
    }

    const body = await c.req.json();
    const { content } = body;

    if (typeof content!=='string'||content.length>2000||!await safeText(c.env.DB,content)||!content.trim()) {
      return c.json({ success: false, error: 'Message content is required' }, 400);
    }

    const edited=await c.env.DB.prepare(`
      UPDATE chat_messages SET content = ?, is_edited = 1, updated_at = datetime('now') WHERE id = ? AND NOT EXISTS(SELECT 1 FROM community_reviews WHERE message=chat_messages.id)
    `).bind(content.trim(), messageId).run();
    if(!edited.meta.changes)return c.json({success:false,error:'Reviewed messages cannot be edited.'},409);
    await notifyRoom(c.env,String(message.room_id));

    return c.json({ success: true, message: 'Message updated' });
  } catch (error) {
    console.error('Error editing message:', error);
    return c.json({ success: false, error: 'Failed to edit message' }, 500);
  }
});

// Delete a message
chatApp.delete('/messages/:id', async (c) => {
  try {
    const messageId = c.req.param('id');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    const message = await c.env.DB.prepare(`
      SELECT cm.*, crm.role as user_role
      FROM chat_messages cm
      LEFT JOIN chat_room_members crm ON cm.room_id = crm.room_id AND crm.user_id = ?
      WHERE cm.id = ?
    `).bind(userId, messageId).first();

    if (!message) {
      return c.json({ success: false, error: 'Message not found' }, 404);
    }

    // Can delete own messages or if moderator/owner
    const canDelete = message.sender_id === userId ||
      message.user_role === 'owner' ||
      message.user_role === 'moderator';

    if (!canDelete) {
      return c.json({ success: false, error: 'Cannot delete this message' }, 403);
    }

    await c.env.DB.prepare(`
      UPDATE chat_messages SET is_deleted = 1, deleted_by = ?, updated_at = datetime('now') WHERE id = ?
    `).bind(userId, messageId).run();

    await notifyRoom(c.env,String(message.room_id));
    return c.json({ success: true, message: 'Message deleted' });
  } catch (error) {
    console.error('Error deleting message:', error);
    return c.json({ success: false, error: 'Failed to delete message' }, 500);
  }
});

// =============================================
// REACTION ROUTES
// =============================================

// Add reaction
chatApp.post('/messages/:id/reactions', async (c) => {
  try {
    const messageId = c.req.param('id');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    const body = await c.req.json();
    const { emoji } = body;

    if (!emoji) {
      return c.json({ success: false, error: 'Emoji is required' }, 400);
    }

    // Verify message exists and user has access
    const message = await c.env.DB.prepare(`
      SELECT cm.room_id FROM chat_messages cm
      INNER JOIN chat_room_members crm ON cm.room_id = crm.room_id AND crm.user_id = ?
      WHERE cm.id = ?
    `).bind(userId, messageId).first();

    if (!message) {
      return c.json({ success: false, error: 'Message not found or no access' }, 404);
    }

    // Add reaction (ignore if already exists)
    try {
      await c.env.DB.prepare(`
        INSERT INTO chat_message_reactions (id, message_id, user_id, emoji, created_at)
        VALUES (?, ?, ?, ?, datetime('now'))
      `).bind(generateId('reaction'), messageId, userId, emoji).run();
    } catch {
      // Already reacted with this emoji - remove it (toggle behavior)
      await c.env.DB.prepare(`
        DELETE FROM chat_message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?
      `).bind(messageId, userId, emoji).run();
    }

    return c.json({ success: true, message: 'Reaction toggled' });
  } catch (error) {
    console.error('Error adding reaction:', error);
    return c.json({ success: false, error: 'Failed to add reaction' }, 500);
  }
});

// Remove reaction
chatApp.delete('/messages/:id/reactions/:emoji', async (c) => {
  try {
    const messageId = c.req.param('id');
    const emoji = decodeURIComponent(c.req.param('emoji'));
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    await c.env.DB.prepare(`
      DELETE FROM chat_message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?
    `).bind(messageId, userId, emoji).run();

    return c.json({ success: true, message: 'Reaction removed' });
  } catch (error) {
    console.error('Error removing reaction:', error);
    return c.json({ success: false, error: 'Failed to remove reaction' }, 500);
  }
});

// =============================================
// USER SEARCH & BLOCKING
// =============================================

// Search users for DM
chatApp.get('/users/search', async (c) => {
  try {
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    const query = c.req.query('q');

    if (!query || query.length < 2) {
      return c.json({ success: true, data: [] });
    }

    const users = await c.env.DB.prepare(`
      SELECT u.id, u.name, u.avatar_url, u.school_level
      FROM users u
      WHERE u.id != ?
      AND u.name LIKE ?
      AND u.id NOT IN (
        SELECT blocked_id FROM chat_user_blocks WHERE blocker_id = ?
      )
      AND u.id NOT IN (
        SELECT blocker_id FROM chat_user_blocks WHERE blocked_id = ?
      )
      LIMIT 20
    `).bind(userId, `%${query}%`, userId, userId).all();

    // Check if DM already exists with each user: one batched lookup over the
    // (≤20) candidate ids instead of one EXISTS query per user.
    const dmRoomByUser = new Map<string, string>();
    if (users.results.length > 0) {
      const candidateIds = users.results.map(
        (u: Record<string, unknown>) => u.id as string
      );
      const placeholders = candidateIds.map(() => '?').join(',');
      const existingDms = await c.env.DB.prepare(`
        SELECT crm2.user_id, cr.id as room_id
        FROM chat_rooms cr
        JOIN chat_room_members crm2 ON crm2.room_id = cr.id
        WHERE cr.type = 'dm'
        AND crm2.user_id IN (${placeholders})
        AND EXISTS (
          SELECT 1 FROM chat_room_members WHERE room_id = cr.id AND user_id = ?
        )
      `).bind(...candidateIds, userId).all();

      for (const row of existingDms.results as Record<string, unknown>[]) {
        // First match wins, mirroring the per-user LIMIT-1 lookup.
        if (!dmRoomByUser.has(row.user_id as string)) {
          dmRoomByUser.set(row.user_id as string, row.room_id as string);
        }
      }
    }

    const usersWithDmStatus = users.results.map((user: Record<string, unknown>) => ({
      id: user.id,
      name: user.name,
      avatarUrl: user.avatar_url,
      schoolLevel: user.school_level,
      existingDmId: dmRoomByUser.get(user.id as string) || null,
    }));

    return c.json({ success: true, data: usersWithDmStatus });
  } catch (error) {
    console.error('Error searching users:', error);
    return c.json({ success: false, error: 'Failed to search users' }, 500);
  }
});

// Block a user
chatApp.post('/blocked/:userId', async (c) => {
  try {
    const targetUserId = c.req.param('userId');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    const body = await c.req.json();
    const { reason } = body;

    await c.env.DB.prepare(`
      INSERT INTO chat_user_blocks (id, blocker_id, blocked_id, reason, created_at)
      VALUES (?, ?, ?, ?, datetime('now'))
      ON CONFLICT(blocker_id, blocked_id) DO NOTHING
    `).bind(generateId('block'), userId, targetUserId, reason || null).run();

    return c.json({ success: true, message: 'User blocked' });
  } catch (error) {
    console.error('Error blocking user:', error);
    return c.json({ success: false, error: 'Failed to block user' }, 500);
  }
});

// Unblock a user
chatApp.delete('/blocked/:userId', async (c) => {
  try {
    const targetUserId = c.req.param('userId');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    await c.env.DB.prepare(`
      DELETE FROM chat_user_blocks WHERE blocker_id = ? AND blocked_id = ?
    `).bind(userId, targetUserId).run();

    return c.json({ success: true, message: 'User unblocked' });
  } catch (error) {
    console.error('Error unblocking user:', error);
    return c.json({ success: false, error: 'Failed to unblock user' }, 500);
  }
});

// Get blocked users
chatApp.get('/blocked', async (c) => {
  try {
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    const blocked = await c.env.DB.prepare(`
      SELECT cub.id, cub.reason, cub.created_at, u.id as user_id, u.name, u.avatar_url
      FROM chat_user_blocks cub
      JOIN users u ON cub.blocked_id = u.id
      WHERE cub.blocker_id = ?
      ORDER BY cub.created_at DESC
    `).bind(userId).all();

    return c.json({
      success: true,
      data: blocked.results.map((b: Record<string, unknown>) => ({
        id: b.id,
        userId: b.user_id,
        name: b.name,
        avatarUrl: b.avatar_url,
        reason: b.reason,
        blockedAt: b.created_at,
      })),
    });
  } catch (error) {
    console.error('Error fetching blocked users:', error);
    return c.json({ success: false, error: 'Failed to fetch blocked users' }, 500);
  }
});

// =============================================
// TYPING INDICATORS (Polling)
// =============================================

// Set typing indicator
chatApp.post('/rooms/:id/typing', async (c) => {
  try {
    const roomId = c.req.param('id');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    if(!await c.env.DB.prepare('SELECT 1 FROM chat_room_members WHERE room_id=? AND user_id=?').bind(roomId,userId).first())return c.json({success:false},403);
    // Set typing indicator with 5 second expiry
    await c.env.DB.prepare(`
      INSERT INTO chat_typing_indicators (id, room_id, user_id, started_at, expires_at)
      VALUES (?, ?, ?, datetime('now'), datetime('now', '+5 seconds'))
      ON CONFLICT(room_id, user_id) DO UPDATE SET
        started_at = datetime('now'),
        expires_at = datetime('now', '+5 seconds')
    `).bind(generateId('typing'), roomId, userId).run();

    return c.json({ success: true });
  } catch (error) {
    console.error('Error setting typing:', error);
    return c.json({ success: false, error: 'Failed to set typing' }, 500);
  }
});

// Get typing users for a room
chatApp.get('/rooms/:id/typing', async (c) => {
  try {
    const roomId = c.req.param('id');
    const userId = getUserId(c);

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    // Clean up expired indicators
    await c.env.DB.prepare(`
      DELETE FROM chat_typing_indicators WHERE expires_at < datetime('now')
    `).run();

    // Get active typing users (excluding self)
    const typing = await c.env.DB.prepare(`
      SELECT cti.user_id, u.name
      FROM chat_typing_indicators cti
      JOIN users u ON cti.user_id = u.id
      WHERE cti.room_id = ? AND cti.user_id != ? AND cti.expires_at > datetime('now')
    `).bind(roomId, userId).all();

    return c.json({
      success: true,
      data: typing.results.map((t: Record<string, unknown>) => ({
        id: t.user_id,
        name: t.name,
      })),
    });
  } catch (error) {
    console.error('Error getting typing users:', error);
    return c.json({ success: false, error: 'Failed to get typing users' }, 500);
  }
});

// =============================================
// POLLING ENDPOINT
// =============================================

// Poll for new messages (alternative to WebSocket)
chatApp.get('/rooms/:id/poll', async (c) => {
  try {
    const roomId = c.req.param('id');
    const userId = getUserId(c);
    const since = c.req.query('since'); // ISO timestamp

    if (!userId) {
      return c.json({ success: false, error: 'Authentication required' }, 401);
    }

    // Verify membership
    const membership = await c.env.DB.prepare(`
      SELECT * FROM chat_room_members WHERE room_id = ? AND user_id = ?
        AND EXISTS(SELECT 1 FROM chat_rooms r WHERE r.id=chat_room_members.room_id AND r.is_archived=0
          AND (r.type<>'dm' OR NOT EXISTS(SELECT 1 FROM chat_room_members m JOIN chat_user_blocks b
            ON (b.blocked_id=m.user_id AND b.blocker_id=chat_room_members.user_id) OR (b.blocker_id=m.user_id AND b.blocked_id=chat_room_members.user_id) WHERE m.room_id=r.id)))
        AND NOT EXISTS(SELECT 1 FROM chat_moderation_actions a WHERE a.user_id=chat_room_members.user_id AND (a.room_id=chat_room_members.room_id OR a.room_id IS NULL) AND a.is_active=1 AND a.action_type='ban' AND (a.expires_at IS NULL OR datetime(a.expires_at)>CURRENT_TIMESTAMP))
    `).bind(roomId, userId).first();

    if (!membership) {
      return c.json({ success: false, error: 'Not a member of this room' }, 403);
    }

    // Get new messages since timestamp
    const messages = await c.env.DB.prepare(`
      SELECT
        cm.id, cm.sender_id, cm.content, cm.content_type, cm.is_edited, cm.is_deleted, cm.created_at,
        u.name as sender_name, u.avatar_url as sender_avatar
      FROM chat_messages cm
      LEFT JOIN users u ON cm.sender_id = u.id
      WHERE cm.room_id = ? AND cm.created_at > ?
      ORDER BY cm.created_at ASC
      LIMIT 100
    `).bind(roomId, since || '1970-01-01').all();

    // Get typing users
    const typing = await c.env.DB.prepare(`
      SELECT cti.user_id, u.name
      FROM chat_typing_indicators cti
      JOIN users u ON cti.user_id = u.id
      WHERE cti.room_id = ? AND cti.user_id != ? AND cti.expires_at > datetime('now')
    `).bind(roomId, userId).all();

    return c.json({
      success: true,
      data: {
        messages: messages.results.map((msg: Record<string, unknown>) => ({
          id: msg.id,
          senderId: msg.sender_id,
          content: msg.is_deleted ? '[Message deleted]' : msg.content,
          contentType: msg.content_type,
          isEdited: !!msg.is_edited,
          isDeleted: !!msg.is_deleted,
          createdAt: msg.created_at,
          sender: {
            id: msg.sender_id,
            name: msg.sender_name,
            avatarUrl: msg.sender_avatar,
          },
        })),
        typingUsers: typing.results.map((t: Record<string, unknown>) => ({
          id: t.user_id,
          name: t.name,
        })),
        serverTime: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Error polling:', error);
    return c.json({ success: false, error: 'Failed to poll' }, 500);
  }
});

export { chatApp };
