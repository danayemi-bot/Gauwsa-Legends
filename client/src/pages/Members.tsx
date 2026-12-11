import { useState, useEffect, useContext, useCallback } from 'react';
import {
  collection,
  query,
  where,
  limit,
  getDocs,
  getDoc,
  doc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

const LOCAL_PHONE_KEY_PREFIX = 'gauwsa_member_phone_';

function getLocalPhone(memberId: string): string {
  try {
    return window.localStorage.getItem(`${LOCAL_PHONE_KEY_PREFIX}${memberId}`) || 'Private';
  } catch {
    return 'Private';
  }
}

function setLocalPhone(memberId: string, phoneNo: string) {
  try {
    window.localStorage.setItem(`${LOCAL_PHONE_KEY_PREFIX}${memberId}`, phoneNo);
  } catch {
    // Ignore storage quota errors
  }
}

interface Member {
  id: string;
  regNo: string;
  phoneNo: string;
  course: string;
  role: string;
  userId: string;
  user: { name: string };
}

export default function Members() {
  const { user } = useContext(AuthContext)!;
  const [members, setMembers] = useState<Member[]>([]);
  const [myProfile, setMyProfile] = useState<Member | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [showAddProfile, setShowAddProfile] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [formData, setFormData] = useState({ regNo: '', phoneNo: '', course: '', role: 'Member' });

  const loadMembers = useCallback(async (): Promise<Member[]> => {
    const q = query(
      collection(db, 'members'),
      where('visibility', '==', 'community'),
      limit(100),
    );
    let snap;
    try {
      snap = await getDocs(q);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'members');
    }

    const isAdmin = user?.role === 'ADMIN';
    const hasFirebaseSession = Boolean(auth.currentUser);
    const items = await Promise.all(
      snap.docs.map(async (d) => {
        const data = d.data();
        let phoneNo = 'Private';
        if (hasFirebaseSession && (isAdmin || d.id === auth.currentUser?.uid)) {
          try {
            const contactSnap = await getDoc(doc(db, 'members', d.id, 'private', 'contact'));
            if (contactSnap.exists()) {
              phoneNo = String(contactSnap.data().phoneNo || '');
            }
          } catch {
            phoneNo = 'Private';
          }
        } else if (d.id === user?.id) {
          phoneNo = getLocalPhone(d.id);
        }
        return {
          id: d.id,
          regNo: String(data.regNo || ''),
          phoneNo,
          course: String(data.course || ''),
          role: String(data.role || 'Member'),
          userId: String(data.userId || d.id),
          user: { name: String(data.name || 'Member') },
        };
      }),
    );

    items.sort((a, b) => a.role.localeCompare(b.role));
    return items;
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    void loadMembers().then((items) => {
      if (!active) return;
      setMembers(items);
      setMyProfile(items.find((m) => m.userId === user.id) || null);
      setIsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [user, loadMembers]);

  const refreshMembers = async () => {
    const items = await loadMembers();
    setMembers(items);
    setMyProfile(items.find((m) => m.userId === user?.id) || null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const regNo = formData.regNo.trim().slice(0, 50);
    const phoneNo = formData.phoneNo.trim().slice(0, 30);
    const course = formData.course.trim().slice(0, 100);

    if (regNo.length < 3 || phoneNo.length < 7 || course.length < 2) {
      toast.error('Please enter valid Reg No, Phone No (min 7 digits), and Course.');
      return;
    }

    try {
      const hasFirebaseSession = Boolean(auth.currentUser);
      if (editingMember) {
        const memberPath = `members/${editingMember.id}`;
        const isMe = editingMember.userId === user.id;
        try {
          await updateDoc(doc(db, 'members', editingMember.id), {
            name: (isMe ? user.name : editingMember.user.name).slice(0, 100),
            regNo,
            course,
            ...(user.role === 'ADMIN' ? { role: formData.role, updatedBy: user.id } : {}),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, memberPath);
        }

        if (hasFirebaseSession) {
          const contactPath = `members/${editingMember.id}/private/contact`;
          try {
            await setDoc(
              doc(db, 'members', editingMember.id, 'private', 'contact'),
              {
                userId: editingMember.userId,
                phoneNo,
                updatedAt: serverTimestamp(),
              },
              { merge: true },
            );
          } catch (error) {
            handleFirestoreError(error, OperationType.WRITE, contactPath);
          }
        } else {
          setLocalPhone(editingMember.id, phoneNo);
        }

        toast.success('Profile updated!');
      } else {
        const memberPath = `members/${user.id}`;
        try {
          await setDoc(doc(db, 'members', user.id), {
            userId: user.id,
            name: user.name.slice(0, 100),
            regNo,
            course,
            role: 'Member',
            visibility: 'community',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, memberPath);
        }

        if (hasFirebaseSession) {
          const contactPath = `members/${user.id}/private/contact`;
          try {
            await setDoc(doc(db, 'members', user.id, 'private', 'contact'), {
              userId: user.id,
              phoneNo,
              updatedAt: serverTimestamp(),
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, contactPath);
          }
        } else {
          setLocalPhone(user.id, phoneNo);
        }

        toast.success('Profile added to the list!');
      }

      setShowAddProfile(false);
      setEditingMember(null);
      setFormData({ regNo: '', phoneNo: '', course: '', role: 'Member' });
      await refreshMembers();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Action failed');
    }
  };

  const openEditModal = (member: Member) => {
    setEditingMember(member);
    setFormData({
      regNo: member.regNo,
      phoneNo: member.phoneNo === 'Private' ? '' : member.phoneNo,
      course: member.course,
      role: member.role,
    });
  };

  if (isLoading) return <div className="text-gray-500">Loading members...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Members Directory</h1>

        {!myProfile && (
          <button
            onClick={() => setShowAddProfile(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
          >
            + Add My Profile
          </button>
        )}
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 text-sm">
              <th className="p-4 font-semibold">S/NO</th>
              <th className="p-4 font-semibold">Full Name</th>
              <th className="p-4 font-semibold">Reg No</th>
              <th className="p-4 font-semibold">Phone No</th>
              <th className="p-4 font-semibold">Course</th>
              <th className="p-4 font-semibold">Role</th>
              <th className="p-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {members.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-gray-500">
                  No members found in the directory yet.
                </td>
              </tr>
            ) : (
              members.map((member, index) => {
                const isMe = member.userId === user?.id;
                const isAdmin = user?.role === 'ADMIN';
                const canEdit = isMe || isAdmin;

                return (
                  <tr key={member.id} className="hover:bg-gray-50 transition">
                    <td className="p-4 text-gray-600">{index + 1}</td>
                    <td className="p-4 font-medium text-gray-800">
                      {member.user.name} {isMe && <span className="text-xs text-blue-500 ml-1">(You)</span>}
                    </td>
                    <td className="p-4 text-gray-600">{member.regNo}</td>
                    <td className="p-4 text-gray-600">{member.phoneNo}</td>
                    <td className="p-4 text-gray-600">{member.course}</td>
                    <td className="p-4">
                      <span
                        className={`px-2 py-1 rounded text-xs font-medium ${
                          member.role === 'Admin'
                            ? 'bg-purple-100 text-purple-700'
                            : member.role === 'Chair'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {member.role}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      {canEdit && (
                        <button
                          onClick={() => openEditModal(member)}
                          className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {(showAddProfile || editingMember) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md shadow-xl">
            <h2 className="text-xl font-bold mb-4">
              {editingMember ? 'Edit Member Details' : 'Add Your Profile'}
            </h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reg No</label>
                <input
                  type="text"
                  value={formData.regNo}
                  onChange={(e) => setFormData({ ...formData, regNo: e.target.value })}
                  className="w-full px-3 py-2 border rounded"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone No</label>
                <input
                  type="text"
                  value={formData.phoneNo}
                  onChange={(e) => setFormData({ ...formData, phoneNo: e.target.value })}
                  className="w-full px-3 py-2 border rounded"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Course</label>
                <input
                  type="text"
                  value={formData.course}
                  onChange={(e) => setFormData({ ...formData, course: e.target.value })}
                  className="w-full px-3 py-2 border rounded"
                  required
                />
              </div>

              {user?.role === 'ADMIN' && editingMember && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3 py-2 border rounded bg-white"
                  >
                    <option value="Member">Member</option>
                    <option value="Treasurer">Treasurer</option>
                    <option value="Secretary">Secretary</option>
                    <option value="Chair-Person">Chair Person</option>
                    <option value="Organizer">Organizer</option>
                    <option value="Chair-Lady">Chair Lady</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddProfile(false);
                    setEditingMember(null);
                  }}
                  className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
                >
                  {editingMember ? 'Save Changes' : 'Add to List'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}